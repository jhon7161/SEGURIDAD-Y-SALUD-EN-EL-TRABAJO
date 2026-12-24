import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import type {
  AssignAffiliationInput,
  CompanyArlContractInput,
  TerminateAffiliationInput,
  UpdateAffiliationInput,
} from './schemas.js';

export interface AffiliationActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

async function ctx(client: PoolClient, actor: AffiliationActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

export async function listAffiliations(
  pool: Pool,
  actor: AffiliationActor,
  filters: { employeeId?: string; status?: string } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['a.tenant_id = $1', 'a.deleted_at IS NULL'];
      if (filters.employeeId) {
        params.push(filters.employeeId);
        where.push(`a.employee_id = $${params.length}`);
      }
      if (filters.status) {
        params.push(filters.status);
        where.push(`a.status = $${params.length}::app.affiliation_status`);
      }
      const r = await client.query(
        `SELECT a.id, a.employee_id,
                e.first_name || ' ' || COALESCE(e.last_name, '') AS employee_name,
                e.document_number, e.email::text AS email,
                (e.user_id IS NOT NULL) AS has_account,
                a.contract_id, c.contract_number,
                a.entity_type::text AS entity_type,
                a.entity_name, a.affiliation_number,
                a.start_date, a.end_date,
                CASE
                  WHEN a.status = 'active'
                    AND a.start_date > current_date THEN 'scheduled'
                  ELSE a.status
                END::text AS status,
                a.disaffiliation_due_date, a.document_path, a.notes
           FROM hr.social_security_affiliations a
           JOIN hr.employees e ON e.id = a.employee_id
           LEFT JOIN hr.contracts c ON c.id = a.contract_id
          WHERE ${where.join(' AND ')}
          ORDER BY e.first_name, a.entity_type`,
        params,
      );
      return { items: r.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function listMyAffiliations(
  pool: Pool,
  actor: AffiliationActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const employee = await client.query<{ id: string }>(
        `SELECT id FROM hr.employees
          WHERE tenant_id = $1 AND user_id = $2 AND deleted_at IS NULL
          ORDER BY created_at
          LIMIT 1`,
        [actor.tenantId, actor.userId],
      );
      const employeeId = employee.rows[0]?.id;
      if (!employeeId) return { items: [] };
      const result = await client.query(
        `SELECT a.id, a.entity_type::text AS entity_type, a.entity_name,
                a.affiliation_number, a.start_date::text AS start_date,
                a.end_date::text AS end_date,
                CASE
                  WHEN a.status = 'active'
                    AND a.start_date > current_date THEN 'scheduled'
                  ELSE a.status
                END::text AS status,
                a.document_path
           FROM hr.social_security_affiliations a
          WHERE a.tenant_id = $1 AND a.employee_id = $2 AND a.deleted_at IS NULL
          ORDER BY a.entity_type`,
        [actor.tenantId, employeeId],
      );
      return { items: result.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function assignAffiliation(
  pool: Pool,
  actor: AffiliationActor,
  input: AssignAffiliationInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (input.document_path) {
        assertTenantStoragePath(actor.tenantId, input.document_path);
      }
      const employee = await client.query<{ id: string }>(
        `SELECT id FROM hr.employees
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.employee_id, actor.tenantId],
      );
      if (!employee.rows[0]) {
        throw new AppError(
          'not_found',
          'El colaborador no existe en la empresa',
          404,
        );
      }
      const startDate =
        input.start_date ?? new Date().toISOString().slice(0, 10);
      const scheduled =
        new Date(`${startDate}T12:00:00`).getTime() > Date.now();
      const status = scheduled ? 'scheduled' : 'active';

      // Cambiar una ARL conserva la anterior como historial y cierra su
      // vigencia el día anterior al nuevo inicio cuando este es futuro.
      await client.query(
        `UPDATE hr.social_security_affiliations
            SET status = 'terminated',
                end_date = COALESCE(
                  end_date,
                  CASE
                    WHEN $4::date > current_date THEN $4::date - 1
                    ELSE current_date
                  END
                ),
                disaffiliation_due_date = COALESCE(disaffiliation_due_date, current_date),
                notes = CASE
                  WHEN $5::text IS NULL THEN notes
                  ELSE concat_ws(' | ', nullif(notes, ''), $5)
                END,
                updated_at = now()
          WHERE tenant_id = $1
            AND employee_id = $2
            AND entity_type = $3::app.affiliation_entity
            AND deleted_at IS NULL
            AND status IN ('active', 'scheduled')`,
        [
          actor.tenantId,
          input.employee_id,
          input.entity_type,
          startDate,
          `Reemplazada por ${input.entity_name}`,
        ],
      );

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO hr.social_security_affiliations (
           tenant_id, employee_id, contract_id, entity_type, entity_name,
           affiliation_number, start_date, status, document_path, notes
         ) VALUES (
           $1, $2, NULL, $3::app.affiliation_entity, $4,
           $5, $6::date, $7::app.affiliation_status, $8, $9
         )
         RETURNING id`,
        [
          actor.tenantId,
          input.employee_id,
          input.entity_type,
          input.entity_name,
          input.affiliation_number ?? null,
          startDate,
          status,
          input.document_path ?? null,
          input.notes ?? null,
        ],
      );

      await client.query(
        `UPDATE hr.document_compliance
            SET deleted_at = now(), updated_at = now()
          WHERE tenant_id = $1
            AND employee_id = $2
            AND document_type::text = $3
            AND deleted_at IS NULL`,
        [actor.tenantId, input.employee_id, input.entity_type],
      );

      return { id: inserted.rows[0]!.id };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function updateAffiliation(
  pool: Pool,
  actor: AffiliationActor,
  id: string,
  input: UpdateAffiliationInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (typeof input.document_path === 'string') {
        assertTenantStoragePath(actor.tenantId, input.document_path);
      }
      const fields: string[] = [];
      const vals: unknown[] = [];
      let i = 1;
      for (const key of [
        'entity_name',
        'affiliation_number',
        'document_path',
        'notes',
      ] as const) {
        if (input[key] !== undefined) {
          fields.push(`${key} = $${i++}`);
          vals.push(input[key]);
        }
      }
      if (input.start_date !== undefined) {
        fields.push(`start_date = $${i++}`);
        vals.push(input.start_date);
      }
      if (input.end_date !== undefined) {
        fields.push(`end_date = $${i++}`);
        vals.push(input.end_date);
        fields.push(
          `status = CASE WHEN $${i}::date IS NOT NULL AND $${i}::date <= current_date THEN 'pending_disaffiliation'::app.affiliation_status ELSE status END`,
        );
        fields.push(`disaffiliation_due_date = $${i}::date`);
        i += 1;
        vals.push(input.end_date);
      }
      if (fields.length === 0) {
        throw new AppError('bad_request', 'Sin campos para actualizar', 400);
      }
      vals.push(id, actor.tenantId);
      const r = await client.query<{
        id: string;
        employee_id: string;
        entity_type: string;
        status: string;
        entity_name: string | null;
        start_date: string | null;
      }>(
        `UPDATE hr.social_security_affiliations
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${i++} AND tenant_id = $${i} AND deleted_at IS NULL
          RETURNING id, employee_id, entity_type::text, status::text,
                    entity_name, start_date::text`,
        vals,
      );
      if (r.rowCount === 0) {
        throw new AppError('not_found', 'Afiliación no encontrada', 404);
      }
      const updated = r.rows[0]!;
      if (
        ['active', 'scheduled'].includes(updated.status) &&
        updated.entity_name?.trim() &&
        updated.start_date
      ) {
        // La afiliación ya es la fuente de verdad; evita que el mismo
        // documento aparezca como pendiente duplicado en Vencimientos.
        await client.query(
          `UPDATE hr.document_compliance
              SET deleted_at = now(), updated_at = now()
            WHERE tenant_id = $1
              AND employee_id = $2
              AND document_type::text = $3
              AND deleted_at IS NULL`,
          [actor.tenantId, updated.employee_id, updated.entity_type],
        );
      }
      return { id: updated.id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

interface CompanyArlContractRow {
  id: string;
  provider_name: string;
  contract_number: string;
  start_date: string;
  end_date: string | null;
  status: 'active' | 'retired';
  document_path: string | null;
  document_name: string | null;
  notes: string | null;
  created_at: string;
  retired_at: string | null;
}

export async function listCompanyArlContracts(
  pool: Pool,
  actor: AffiliationActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<CompanyArlContractRow>(
        `SELECT id, provider_name, contract_number,
                start_date::text AS start_date, end_date::text AS end_date,
                status, document_path, document_name, notes,
                created_at, retired_at
           FROM sst.company_arl_contracts
          WHERE tenant_id = $1
          ORDER BY (status = 'active') DESC, start_date DESC, created_at DESC`,
        [actor.tenantId],
      );
      return {
        current:
          result.rows.find((item) => item.status === 'active') ?? null,
        items: result.rows,
      };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function assignCompanyArlContract(
  pool: Pool,
  actor: AffiliationActor,
  input: CompanyArlContractInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (input.document_path) {
        assertTenantStoragePath(actor.tenantId, input.document_path);
      }
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1), 0)', [
        `company_arl:${actor.tenantId}`,
      ]);
      await client.query(
        `UPDATE sst.company_arl_contracts
            SET status = 'retired',
                end_date = COALESCE(
                  end_date,
                  CASE
                    WHEN $3::date > current_date THEN $3::date - 1
                    ELSE current_date
                  END
                ),
                retired_at = now(),
                retired_by = $2,
                notes = CASE
                  WHEN $4::text IS NULL THEN notes
                  ELSE concat_ws(' | ', nullif(notes, ''), $4)
                END,
                updated_at = now()
          WHERE tenant_id = $1
            AND status = 'active'`,
        [
          actor.tenantId,
          actor.userId,
          input.start_date,
          `Reemplazada por ${input.provider_name}`,
        ],
      );
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO sst.company_arl_contracts (
           tenant_id, provider_name, contract_number, start_date, status,
           document_path, document_name, notes, created_by
         ) VALUES ($1, $2, $3, $4::date, 'active', $5, $6, $7, $8)
         RETURNING id`,
        [
          actor.tenantId,
          input.provider_name,
          input.contract_number,
          input.start_date,
          input.document_path ?? null,
          input.document_name ?? null,
          input.notes ?? null,
          actor.userId,
        ],
      );
      return { id: inserted.rows[0]!.id };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function terminateAffiliation(
  pool: Pool,
  actor: AffiliationActor,
  id: string,
  input: TerminateAffiliationInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query(
        `UPDATE hr.social_security_affiliations
            SET status = 'terminated'::app.affiliation_status,
                end_date = COALESCE($1::date, end_date, current_date),
                disaffiliation_due_date = COALESCE($1::date, current_date),
                notes = COALESCE($2, notes),
                updated_at = now()
          WHERE id = $3 AND tenant_id = $4 AND deleted_at IS NULL
          RETURNING id`,
        [input.end_date ?? null, input.notes ?? null, id, actor.tenantId],
      );
      if (r.rowCount === 0) {
        throw new AppError('not_found', 'Afiliación no encontrada', 404);
      }
      return { id: r.rows[0].id, status: 'terminated' };
    });
  } catch (e) { throw mapPostgresError(e); }
}
