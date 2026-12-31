import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { saveStandardRecordWithClient } from './workspace-service.js';
import { colombiaYear } from '../../../lib/dates.js';
import type { SaveStandardRecordInput } from './workspace-schemas.js';

export interface PolicyActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

interface PolicyRecordRow {
  payload: Record<string, unknown>;
  updated_at: string;
}

interface PolicyPublicationRow {
  id: string;
  version: string;
  summary: string | null;
  policy_date: string | null;
  signed_by: string | null;
  published_at: string;
  published_by: string | null;
  published_by_name: string | null;
}

function policyVersion(record: PolicyRecordRow): string {
  const payloadVersion = record.payload.policy_version;
  if (typeof payloadVersion === 'string' && payloadVersion.trim()) {
    return payloadVersion.trim();
  }
  return record.updated_at.slice(0, 10);
}

function policyContent(record: PolicyRecordRow | null) {
  if (!record) {
    return {
      exists: false,
      title: 'Política del SG-SST',
      summary: null,
      policy_date: null,
      signed_by: null,
      published_at: null,
      version: null,
      objectives: [],
    };
  }
  const payload = record.payload;
  return {
    exists: true,
    title: 'Política del SG-SST',
    summary:
      typeof payload.policy_summary === 'string'
        ? payload.policy_summary
        : null,
    policy_date:
      typeof payload.policy_date === 'string' ? payload.policy_date : null,
    signed_by:
      typeof payload.signed_by === 'string' ? payload.signed_by : null,
    published_at:
      typeof payload.published_at === 'string' ? payload.published_at : null,
    version: policyVersion(record),
    objectives: Array.isArray(payload.policy_objectives)
      ? payload.policy_objectives
      : [],
  };
}

async function loadPolicyRecord(
  client: PoolClient,
  tenantId: string,
  standardCode: string,
): Promise<PolicyRecordRow | null> {
  const result = await client.query<PolicyRecordRow>(
    // La publicación es inmutable. Editar la ficha prepara la próxima versión.
    `SELECT p.payload || jsonb_build_object(
              'policy_version', p.version,
              'published_at', p.published_at,
              'policy_summary', coalesce(p.summary, p.payload->>'policy_summary'),
              'policy_date', p.policy_date, 'signed_by', p.signed_by
            ) AS payload, p.published_at::text AS updated_at
       FROM sst.policy_publications p
      WHERE p.tenant_id = $1 AND p.standard_code = $2
        AND p.published_at <= now()
      ORDER BY p.published_at DESC, p.id DESC LIMIT 1`,
    [tenantId, standardCode],
  );
  return result.rows[0] ?? null;
}

async function loadMyAcknowledgment(
  client: PoolClient,
  tenantId: string,
  standardCode: string,
  userId: string,
  version: string | null,
) {
  if (!version) return null;
  const result = await client.query<{ acknowledged_at: string }>(
    `SELECT acknowledged_at::text
       FROM sst.policy_acknowledgements
      WHERE tenant_id = $1 AND standard_code = $2 AND user_id = $3
        AND policy_version = $4
      ORDER BY acknowledged_at DESC
      LIMIT 1`,
    [tenantId, standardCode, userId, version],
  );
  return result.rows[0]?.acknowledged_at ?? null;
}

export async function getPolicyState(
  pool: Pool,
  actor: PolicyActor,
  standardCode = '2.1.1',
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const record = await loadPolicyRecord(
        client,
        actor.tenantId,
        standardCode,
      );
      const version = record ? policyVersion(record) : null;
      const myAcknowledgedAt = await loadMyAcknowledgment(
        client,
        actor.tenantId,
        standardCode,
        actor.userId,
        version,
      );
      const counts = await client.query<{
        acknowledged: number;
        eligible: number;
      }>(
        `SELECT
           (SELECT count(DISTINCT a.user_id)::int
              FROM sst.policy_acknowledgements a
             WHERE a.tenant_id = $1 AND a.standard_code = $2
               AND a.policy_version = $3) AS acknowledged,
           (SELECT count(*)::int
              FROM hr.employees e
             WHERE e.tenant_id = $1
               AND e.user_id IS NOT NULL
               AND e.deleted_at IS NULL
               AND e.employment_status NOT IN ('terminated', 'inactive')) AS eligible`,
        [actor.tenantId, standardCode, version],
      );
      const acknowledged = counts.rows[0]?.acknowledged ?? 0;
      const eligible = counts.rows[0]?.eligible ?? 0;
      const publications = await client.query<PolicyPublicationRow>(
        `SELECT p.id, p.version, p.summary, p.policy_date::text,
                p.signed_by, p.published_at::text, p.published_by,
                coalesce(m.full_name, m.email::text) AS published_by_name
           FROM sst.policy_publications p
           LEFT JOIN core.memberships m
             ON m.user_id = p.published_by AND m.tenant_id = p.tenant_id
          WHERE p.tenant_id = $1 AND p.standard_code = $2
          ORDER BY p.published_at DESC
          LIMIT 50`,
        [actor.tenantId, standardCode],
      );
      return {
        policy: policyContent(record),
        my_acknowledged_at: myAcknowledgedAt,
        summary: {
          acknowledged,
          eligible,
          pending: Math.max(eligible - acknowledged, 0),
        },
        publications: publications.rows,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function acknowledgePolicy(
  pool: Pool,
  actor: PolicyActor,
  standardCode = '2.1.1',
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const record = await loadPolicyRecord(
        client,
        actor.tenantId,
        standardCode,
      );
      if (!record) {
        throw new AppError(
          'not_found',
          'La empresa aún no ha publicado la política del SG-SST',
          404,
        );
      }
      const version = policyVersion(record);
      const employee = await client.query<{ id: string }>(
        `SELECT id FROM hr.employees
          WHERE tenant_id = $1 AND user_id = $2 AND deleted_at IS NULL
          LIMIT 1`,
        [actor.tenantId, actor.userId],
      );
      await client.query(
        `INSERT INTO sst.policy_acknowledgements (
           tenant_id, standard_code, policy_version, user_id, employee_id
         )
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (tenant_id, standard_code, policy_version, user_id)
         DO UPDATE SET acknowledged_at = now(), employee_id = EXCLUDED.employee_id`,
        [
          actor.tenantId,
          standardCode,
          version,
          actor.userId,
          employee.rows[0]?.id ?? null,
        ],
      );
      return {
        acknowledged_at: new Date().toISOString(),
        policy_version: version,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function publishPolicy(
  pool: Pool,
  actor: PolicyActor,
  input: SaveStandardRecordInput,
  standardCode = '2.1.1',
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const now = new Date().toISOString();
      const version = `${now.slice(0, 10)} ${now.slice(11, 19)}`;
      const payload: Record<string, unknown> = {
        ...(input.payload ?? {}),
        published_at: now,
        policy_version: version,
      };

      await saveStandardRecordWithClient(
        client,
        actor,
        standardCode,
        { ...input, payload, status: 'complete' },
        colombiaYear(),
      );

      const summary =
        input.summary ??
        (typeof payload.policy_summary === 'string'
          ? payload.policy_summary
          : null);
      const policyDate =
        typeof payload.policy_date === 'string' && payload.policy_date
          ? payload.policy_date
          : null;
      const signedBy =
        typeof payload.signed_by === 'string' ? payload.signed_by : null;

      const publication = await client.query<PolicyPublicationRow>(
        `INSERT INTO sst.policy_publications
           (tenant_id, standard_code, version, summary, policy_date, signed_by,
            published_at, published_by, payload)
         VALUES ($1,$2,$3,$4,$5::date,$6,$7::timestamptz,$8,$9::jsonb)
         RETURNING id, version, summary, policy_date::text, signed_by,
                   published_at::text, published_by,
                   (
                     SELECT coalesce(m.full_name, m.email::text)
                       FROM core.memberships m
                      WHERE m.user_id = $8 AND m.tenant_id = $1
                      LIMIT 1
                   ) AS published_by_name`,
        [
          actor.tenantId,
          standardCode,
          version,
          summary,
          policyDate,
          signedBy,
          now,
          actor.userId,
          JSON.stringify(payload),
        ],
      );
      const pub = publication.rows[0]!;

      await client.query(
        `INSERT INTO hr.notifications
           (tenant_id, recipient_user_id, kind, title, message, entity_type,
            entity_id)
         SELECT $1, e.user_id, 'sst_policy.published', $2, $3, 'sst_policy', $4
           FROM hr.employees e
          WHERE e.tenant_id = $1
            AND e.deleted_at IS NULL
            AND e.user_id IS NOT NULL
            AND e.employment_status NOT IN ('terminated', 'inactive')`,
        [
          actor.tenantId,
          'Nueva política SST publicada',
          'La empresa publicó una nueva versión de la política del SG-SST. Léela y registra tu acuse en la aplicación.',
          pub.id,
        ],
      );

      return {
        publication: pub,
        version,
        published_at: now,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listPolicyAcknowledgements(
  pool: Pool,
  actor: PolicyActor,
  standardCode = '2.1.1',
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const record = await loadPolicyRecord(
        client,
        actor.tenantId,
        standardCode,
      );
      const version = record ? policyVersion(record) : null;
      const result = await client.query<{
        id: string;
        user_id: string;
        employee_id: string | null;
        employee_name: string | null;
        document_number: string | null;
        user_name: string | null;
        user_email: string | null;
        policy_version: string;
        acknowledged_at: string;
      }>(
        `SELECT a.id, a.user_id, a.employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_number,
                coalesce(m.full_name, m.email::text) AS user_name,
                m.email::text AS user_email,
                a.policy_version, a.acknowledged_at::text
           FROM sst.policy_acknowledgements a
           LEFT JOIN hr.employees e ON e.id = a.employee_id
           LEFT JOIN core.memberships m
             ON m.user_id = a.user_id AND m.tenant_id = a.tenant_id
          WHERE a.tenant_id = $1 AND a.standard_code = $2
            AND a.policy_version = $3
          ORDER BY a.acknowledged_at DESC`,
        [actor.tenantId, standardCode, version],
      );
      return {
        policy: policyContent(record),
        items: result.rows,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
