import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  CreateManagementRecordInput,
  UpdateManagementRecordInput,
} from './management-schemas.js';

export interface ManagementActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export interface ManagementFilters {
  recordType?: string;
  status?: string;
  standardCode?: string;
  siteId?: string;
  search?: string;
}

async function ctx(client: PoolClient, actor: ManagementActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function assertStandardCodes(
  client: PoolClient,
  codes: string[] | undefined,
): Promise<void> {
  if (!codes || codes.length === 0) return;
  const result = await client.query<{ code: string }>(
    `SELECT code FROM sst.standards_catalog
      WHERE code = ANY($1::text[]) AND deleted_at IS NULL`,
    [codes],
  );
  const found = new Set(result.rows.map((row) => row.code));
  const missing = codes.filter((code) => !found.has(code));
  if (missing.length > 0) {
    throw new AppError(
      'bad_request',
      `Los estándares no existen: ${missing.join(', ')}`,
      400,
    );
  }
}

async function assertSite(
  client: PoolClient,
  tenantId: string,
  siteId: string | null | undefined,
): Promise<void> {
  if (!siteId) return;
  const result = await client.query(
    `SELECT 1 FROM core.sites
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [siteId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'La sede no pertenece a la empresa', 400);
  }
}

async function assertEmployee(
  client: PoolClient,
  tenantId: string,
  employeeId: string | null | undefined,
): Promise<void> {
  if (!employeeId) return;
  const result = await client.query(
    `SELECT 1 FROM hr.employees
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [employeeId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'El colaborador no pertenece a la empresa', 400);
  }
}

async function assertMembership(
  client: PoolClient,
  tenantId: string,
  userId: string | null | undefined,
): Promise<void> {
  if (!userId) return;
  const result = await client.query(
    `SELECT 1 FROM core.memberships
      WHERE user_id = $1 AND tenant_id = $2 AND status = 'active' AND deleted_at IS NULL`,
    [userId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'El usuario no pertenece a la empresa', 400);
  }
}

async function hasPermission(
  client: PoolClient,
  permission: string,
): Promise<boolean> {
  const result = await client.query<{ allowed: boolean }>(
    'SELECT app.has_permission($1) AS allowed',
    [permission],
  );
  return Boolean(result.rows[0]?.allowed);
}

function isPesvRecord(
  recordType: unknown,
  metadata: unknown,
): boolean {
  return (
    recordType === 'otro' &&
    Boolean(metadata) &&
    typeof metadata === 'object' &&
    !Array.isArray(metadata) &&
    (metadata as Record<string, unknown>).conditional_requirement === 'pesv'
  );
}

/**
 * `sst.manage` administra todos los registros de gestión. `pesv.manage`
 * únicamente puede crear o mantener el registro condicional del PESV.
 */
async function assertRecordManagePermission(
  client: PoolClient,
  recordType: unknown,
  metadata: unknown,
): Promise<void> {
  const pesv = isPesvRecord(recordType, metadata);
  if (pesv) {
    const enabled = await client.query<{ enabled: boolean }>(
      'SELECT app.tenant_feature_enabled($1) AS enabled',
      ['pesv'],
    );
    if (!enabled.rows[0]?.enabled) {
      throw new AppError(
        'module_disabled',
        'El módulo PESV no está habilitado para esta empresa.',
        403,
      );
    }
    if (
      (await hasPermission(client, 'sst.manage')) ||
      (await hasPermission(client, 'pesv.manage'))
    ) {
      return;
    }
  } else if (await hasPermission(client, 'sst.manage')) {
    return;
  }
  throw new AppError(
    'forbidden',
    'No tienes permiso para administrar este tipo de registro',
    403,
  );
}

function normalizedProgress(
  status: string | undefined,
  progress: number | undefined,
): number {
  if (status === 'completed' || status === 'verified') return 100;
  return progress ?? 0;
}

export async function listManagementRecords(
  pool: Pool,
  actor: ManagementActor,
  filters: ManagementFilters = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const params: unknown[] = [actor.tenantId];
      const where = ['r.tenant_id = $1', 'r.deleted_at IS NULL'];

      if (filters.recordType) {
        params.push(filters.recordType);
        where.push(`r.record_type = $${params.length}`);
      }
      if (filters.status) {
        params.push(filters.status);
        where.push(`r.status = $${params.length}`);
      }
      if (filters.standardCode) {
        params.push(filters.standardCode);
        where.push(`$${params.length} = ANY(r.standard_codes)`);
      }
      if (filters.siteId) {
        params.push(filters.siteId);
        where.push(`r.site_id = $${params.length}`);
      }
      if (filters.search) {
        params.push(`%${filters.search}%`);
        where.push(
          `(r.title ILIKE $${params.length} OR coalesce(r.description, '') ILIKE $${params.length})`,
        );
      }

      const result = await client.query(
        `SELECT r.id, r.record_type, r.standard_codes, r.title, r.description,
                r.site_id, s.name AS site_name,
                r.responsible_user_id, r.responsible_employee_id,
                trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
                e.document_number,
                m.email AS user_email,
                coalesce(m.full_name, m.email) AS user_name,
                r.start_date::text, r.due_date::text, r.status, r.progress,
                r.evidence_path, r.evidence_name, r.signed_date::text,
                r.metadata, r.created_at, r.updated_at
           FROM sst.management_records r
           LEFT JOIN core.sites s ON s.id = r.site_id
           LEFT JOIN hr.employees e ON e.id = r.responsible_employee_id
           LEFT JOIN core.memberships m
             ON m.user_id = r.responsible_user_id AND m.tenant_id = r.tenant_id
          WHERE ${where.join(' AND ')}
          ORDER BY
            CASE r.status
              WHEN 'in_progress' THEN 1
              WHEN 'planned' THEN 2
              WHEN 'completed' THEN 3
              WHEN 'verified' THEN 4
              ELSE 5
            END,
            r.due_date NULLS LAST,
            r.created_at DESC`,
        params,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createManagementRecord(
  pool: Pool,
  actor: ManagementActor,
  input: CreateManagementRecordInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertRecordManagePermission(
        client,
        input.record_type,
        input.metadata ?? null,
      );
      await assertStandardCodes(client, input.standard_codes);
      await assertSite(client, actor.tenantId, input.site_id);
      await assertEmployee(client, actor.tenantId, input.responsible_employee_id);
      await assertMembership(client, actor.tenantId, input.responsible_user_id);
      const result = await client.query<{ id: string }>(
        `INSERT INTO sst.management_records
           (tenant_id, site_id, record_type, standard_codes, title, description,
            responsible_user_id, responsible_employee_id, start_date, due_date,
            status, progress, evidence_path, evidence_name, signed_date, created_by,
            metadata)
         VALUES ($1,$2,$3,$4::text[],$5,$6,$7,$8,$9::date,$10::date,
                 COALESCE($11,'planned'),$12,$13,$14,$15::date,$16,$17::jsonb)
         RETURNING id`,
        [
          actor.tenantId,
          input.site_id ?? null,
          input.record_type,
          input.standard_codes,
          input.title,
          input.description ?? null,
          input.responsible_user_id ?? null,
          input.responsible_employee_id ?? null,
          input.start_date ?? null,
          input.due_date ?? null,
          input.status ?? 'planned',
          normalizedProgress(input.status, input.progress),
          input.evidence_path ?? null,
          input.evidence_name ?? null,
          input.signed_date ?? null,
          actor.userId,
          input.metadata ?? {},
        ],
      );
      return { id: result.rows[0]!.id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateManagementRecord(
  pool: Pool,
  actor: ManagementActor,
  id: string,
  input: UpdateManagementRecordInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const existing = await client.query<{
        id: string;
        site_id: string | null;
        record_type: string;
        standard_codes: string[];
        title: string;
        description: string | null;
        responsible_user_id: string | null;
        responsible_employee_id: string | null;
        start_date: string | null;
        due_date: string | null;
        status: string;
        progress: number;
        evidence_path: string | null;
        evidence_name: string | null;
        signed_date: string | null;
        metadata: Record<string, unknown>;
      }>(
        `SELECT id, site_id, record_type, standard_codes, title, description,
                responsible_user_id, responsible_employee_id,
                start_date::text, due_date::text, status, progress,
                evidence_path, evidence_name, signed_date::text, metadata
           FROM sst.management_records
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      const current = existing.rows[0];
      if (!current) {
        throw new AppError('not_found', 'Registro de gestión no encontrado', 404);
      }

      const merged = {
        ...current,
        ...input,
        standard_codes: input.standard_codes ?? current.standard_codes,
      };
      await assertRecordManagePermission(
        client,
        current.record_type,
        current.metadata,
      );
      if (isPesvRecord(current.record_type, current.metadata)) {
        await assertRecordManagePermission(
          client,
          merged.record_type,
          merged.metadata,
        );
      }
      await assertStandardCodes(client, merged.standard_codes);
      await assertSite(client, actor.tenantId, merged.site_id);
      await assertEmployee(client, actor.tenantId, merged.responsible_employee_id);
      await assertMembership(client, actor.tenantId, merged.responsible_user_id);

      const progress =
        input.progress !== undefined
          ? normalizedProgress(merged.status, input.progress)
          : normalizedProgress(merged.status, current.progress);

      await client.query(
        `UPDATE sst.management_records
            SET site_id = $3,
                record_type = $4,
                standard_codes = $5::text[],
                title = $6,
                description = $7,
                responsible_user_id = $8,
                responsible_employee_id = $9,
                start_date = $10::date,
                due_date = $11::date,
                status = $12,
                progress = $13,
                evidence_path = $14,
                evidence_name = $15,
                signed_date = $16::date,
                metadata = $17::jsonb,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [
          id,
          actor.tenantId,
          merged.site_id,
          merged.record_type,
          merged.standard_codes,
          merged.title,
          merged.description,
          merged.responsible_user_id,
          merged.responsible_employee_id,
          merged.start_date,
          merged.due_date,
          merged.status,
          progress,
          merged.evidence_path,
          merged.evidence_name,
          merged.signed_date,
          merged.metadata ?? {},
        ],
      );
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteManagementRecord(
  pool: Pool,
  actor: ManagementActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const existing = await client.query<{
        record_type: string;
        metadata: Record<string, unknown>;
      }>(
        `SELECT record_type, metadata
           FROM sst.management_records
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      const current = existing.rows[0];
      if (!current) {
        throw new AppError('not_found', 'Registro de gestión no encontrado', 404);
      }
      await assertRecordManagePermission(
        client,
        current.record_type,
        current.metadata,
      );
      const result = await client.query(
        `UPDATE sst.management_records
            SET deleted_at = now(), updated_at = now()
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Registro de gestión no encontrado', 404);
      }
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
