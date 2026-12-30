import { SHARED_STANDARD_CODES } from './standard-scope.js';
import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { colombiaYear } from '../../../lib/dates.js';
import type {
  CreateAuditInput,
  UpdateAuditInput,
} from './audit-schemas.js';

export interface AuditActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export interface StandardAuditRow {
  id: string;
  standard_code: string;
  year: number;
  auditor_user_id: string;
  auditor_name: string;
  auditor_email: string | null;
  auditor_entity: string;
  audit_date: string;
  result: string;
  severity: string | null;
  findings: string;
  recommendation: string;
  due_date: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

const AUDIT_COLUMNS = `id, standard_code, year, auditor_user_id,
  auditor_name, auditor_email, auditor_entity, audit_date::text,
  result, severity, findings, recommendation, due_date::text,
  status, created_at::text, updated_at::text`;

function currentYear(): number {
  return colombiaYear();
}

async function loadAuditRow(
  client: PoolClient,
  tenantId: string,
  id: string,
): Promise<StandardAuditRow | null> {
  const result = await client.query<StandardAuditRow>(
    `SELECT ${AUDIT_COLUMNS}
       FROM sst.standard_audits
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [id, tenantId],
  );
  return result.rows[0] ?? null;
}

export async function loadStandardAudits(
  client: PoolClient,
  tenantId: string,
  standardCode: string,
  year: number,
): Promise<StandardAuditRow[]> {
  const result = await client.query<StandardAuditRow>(
    `SELECT ${AUDIT_COLUMNS}
       FROM sst.standard_audits
      WHERE tenant_id = $1
        AND standard_code = $2
        AND year = $3
        AND deleted_at IS NULL
      ORDER BY audit_date DESC, created_at DESC`,
    [tenantId, standardCode, year],
  );
  return result.rows;
}

export async function listAudits(
  pool: Pool,
  actor: AuditActor,
  filters: { year?: number; standardCode?: string } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const params: unknown[] = [actor.tenantId];
      const where = ['tenant_id = $1', 'deleted_at IS NULL'];
      if (filters.year) {
        params.push(filters.year);
        where.push(`year = $${params.length}`);
      }
      if (filters.standardCode) {
        params.push(filters.standardCode);
        where.push(`standard_code = $${params.length}`);
      }
      const result = await client.query<StandardAuditRow>(
        `SELECT ${AUDIT_COLUMNS}
           FROM sst.standard_audits
          WHERE ${where.join(' AND ')}
          ORDER BY audit_date DESC, created_at DESC
          LIMIT 300`,
        params,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createAudit(
  pool: Pool,
  actor: AuditActor,
  input: CreateAuditInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const standard = await client.query<{ code: string }>(
        `SELECT code
           FROM sst.standards_catalog
          WHERE code = $1 AND deleted_at IS NULL`,
        [input.standard_code],
      );
      if (standard.rowCount === 0) {
        throw new AppError('not_found', 'El estándar no existe', 404);
      }

      const membership = await client.query<{
        full_name: string;
        email: string | null;
      }>(
        `SELECT coalesce(m.full_name, m.email::text, 'Auditor externo') AS full_name,
                m.email::text AS email
           FROM core.memberships m
          WHERE m.user_id = $1
            AND m.tenant_id = $2
            AND m.status = 'active'
            AND m.deleted_at IS NULL
          LIMIT 1`,
        [actor.userId, actor.tenantId],
      );
      const auditor = membership.rows[0];
      if (!auditor) {
        throw new AppError(
          'forbidden',
          'El auditor no tiene una membresía activa en la empresa',
          403,
        );
      }

      const id = await client.query<{ id: string }>(
        `INSERT INTO sst.standard_audits (
           tenant_id, standard_code, year, auditor_user_id, auditor_name,
           auditor_email, auditor_entity, audit_date, result, severity,
           findings, recommendation, due_date
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7,
           COALESCE($8::date, current_date), $9, $10, $11, $12, $13::date
         )
         RETURNING id`,
        [
          actor.tenantId,
          input.standard_code,
          input.year ?? currentYear(),
          actor.userId,
          auditor.full_name,
          auditor.email,
          input.auditor_entity ?? 'Ministerio del Trabajo',
          input.audit_date ?? null,
          input.result,
          input.severity ?? null,
          input.findings,
          input.recommendation,
          input.due_date ?? null,
        ],
      );
      const row = await loadAuditRow(client, actor.tenantId, id.rows[0]!.id);
      if (!row) {
        throw new AppError('internal_error', 'No se pudo crear la auditoría', 500);
      }
      return row;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateAudit(
  pool: Pool,
  actor: AuditActor,
  id: string,
  input: UpdateAuditInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const existing = await client.query<{ auditor_user_id: string }>(
        `SELECT auditor_user_id
           FROM sst.standard_audits
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      const row = existing.rows[0];
      if (!row) {
        throw new AppError('not_found', 'Auditoría no encontrada', 404);
      }
      if (row.auditor_user_id !== actor.userId) {
        throw new AppError(
          'forbidden',
          'Solo el auditor que registró la evaluación puede modificarla',
          403,
        );
      }

      const sets: string[] = [];
      const values: unknown[] = [id, actor.tenantId, actor.userId];
      const add = (column: string, value: unknown, cast = '') => {
        values.push(value);
        sets.push(`${column} = $${values.length}${cast}`);
      };

      if (input.audit_date !== undefined) add('audit_date', input.audit_date, '::date');
      if (input.result !== undefined) add('result', input.result);
      if (input.severity !== undefined) add('severity', input.severity);
      if (input.findings !== undefined) add('findings', input.findings);
      if (input.recommendation !== undefined) {
        add('recommendation', input.recommendation);
      }
      if (input.due_date !== undefined) add('due_date', input.due_date, '::date');
      if (input.status !== undefined) add('status', input.status);
      if (input.auditor_entity !== undefined) {
        add('auditor_entity', input.auditor_entity);
      }

      await client.query(
        `UPDATE sst.standard_audits
            SET ${sets.join(', ')}, updated_at = now()
          WHERE id = $1
            AND tenant_id = $2
            AND auditor_user_id = $3
            AND deleted_at IS NULL`,
        values,
      );
      const updated = await loadAuditRow(client, actor.tenantId, id);
      if (!updated) {
        throw new AppError('not_found', 'Auditoría no encontrada', 404);
      }
      return updated;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getAuditOverview(
  pool: Pool,
  actor: AuditActor,
  year = currentYear(),
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const result = await client.query<{
        code: string;
        title: string;
        description: string;
        group_name: string | null;
        cycle: string;
        sort_order: number;
        assessment_status: string;
        record_status: string | null;
        evidence_count: number;
        audit_count: number;
        latest_result: string | null;
        latest_severity: string | null;
        latest_audit_date: string | null;
        latest_recommendation: string | null;
        latest_due_date: string | null;
        latest_status: string | null;
      }>(
        `SELECT sc.code, sc.title, sc.description, sc.group_name,
                sc.cycle::text, sc.sort_order,
                coalesce(i.status::text, 'pending') AS assessment_status,
                CASE WHEN sc.code = ANY($3::text[]) THEN r.status ELSE yr.status END AS record_status,
                (
                  SELECT count(*)::int
                    FROM sst.standard_evidence e
                   WHERE e.tenant_id = $1
                     AND e.standard_code = sc.code
                     AND e.deleted_at IS NULL
                     AND (cy.status IS DISTINCT FROM 'closed' OR (e.created_at <= cy.closed_at AND e.updated_at <= cy.closed_at))
                     AND ((cy.status IS DISTINCT FROM 'closed' AND sc.code = ANY($3::text[])) OR COALESCE(e.year,
                       extract(year FROM coalesce(e.signed_date, (e.created_at AT TIME ZONE 'America/Bogota')::date))::int) = $2)
                ) AS evidence_count,
                (
                  SELECT count(*)::int
                    FROM sst.standard_audits ar
                   WHERE ar.tenant_id = $1
                     AND ar.standard_code = sc.code
                     AND ar.year = $2
                     AND ar.deleted_at IS NULL
                ) AS audit_count,
                latest.result AS latest_result,
                latest.severity AS latest_severity,
                latest.audit_date::text AS latest_audit_date,
                latest.recommendation AS latest_recommendation,
                latest.due_date::text AS latest_due_date,
                latest.status AS latest_status
           FROM sst.tenant_standards ts
           JOIN sst.standards_catalog sc
             ON sc.id = ts.standard_id AND sc.deleted_at IS NULL
           LEFT JOIN sst.self_assessments a
             ON a.tenant_id = $1 AND a.year = $2
           LEFT JOIN sst.self_assessment_items i
             ON i.assessment_id = a.id AND i.standard_id = sc.id
           LEFT JOIN sst.cycles cy ON cy.tenant_id = $1 AND cy.year = $2
           LEFT JOIN sst.standard_records r
             ON r.tenant_id = $1
            AND r.standard_code = sc.code
            AND r.deleted_at IS NULL
            AND (cy.status IS DISTINCT FROM 'closed' OR r.updated_at <= cy.closed_at)
           LEFT JOIN sst.standard_records_annual yr
             ON yr.tenant_id = $1 AND yr.standard_code = sc.code AND yr.year = $2
            AND yr.deleted_at IS NULL
           LEFT JOIN LATERAL (
             SELECT ar.result, ar.severity, ar.audit_date, ar.recommendation,
                    ar.due_date, ar.status
               FROM sst.standard_audits ar
              WHERE ar.tenant_id = $1
                AND ar.standard_code = sc.code
                AND ar.year = $2
                AND ar.deleted_at IS NULL
              ORDER BY ar.audit_date DESC, ar.created_at DESC
              LIMIT 1
           ) latest ON true
          WHERE ts.tenant_id = $1 AND ts.is_applicable
          ORDER BY sc.sort_order`,
        [actor.tenantId, year, SHARED_STANDARD_CODES],
      );

      const items = result.rows;
      const audited = items.filter((item) => item.audit_count > 0);
      return {
        year,
        items,
        summary: {
          total: items.length,
          audited: audited.length,
          conformes: audited.filter((item) =>
            ['conforme', 'conforme_con_observaciones'].includes(
              item.latest_result ?? '',
            ),
          ).length,
          no_conformes: audited.filter(
            (item) => item.latest_result === 'no_conforme',
          ).length,
          observations: audited.filter(
            (item) => item.latest_result === 'conforme_con_observaciones',
          ).length,
          pending: items.length - audited.length,
          open_recommendations: audited.filter(
            (item) => item.latest_status === 'issued',
          ).length,
        },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
