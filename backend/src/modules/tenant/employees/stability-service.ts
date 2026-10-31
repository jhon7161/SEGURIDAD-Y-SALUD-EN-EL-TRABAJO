import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import type {
  CreateStabilityCaseInput,
  UpdateMyStabilityCaseInput,
  UpdateStabilityCaseInput,
} from './stability-schemas.js';

export interface StabilityActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export interface StabilityType {
  code: string;
  label: string;
  description: string | null;
  legal_basis: string | null;
  default_duration_days: number | null;
  requires_support: boolean;
  sort_order: number;
}

export interface StabilityCase {
  id: string;
  employee_id: string;
  employee_name: string;
  document_number: string;
  site_id: string;
  site_name: string;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  case_type: string;
  case_label: string;
  requires_support: boolean;
  title: string | null;
  description: string | null;
  start_date: string;
  expected_end_date: string | null;
  protection_start_date: string | null;
  protection_end_date: string | null;
  pregnancy_due_date: string | null;
  pension_expected_date: string | null;
  disability_type: string | null;
  disability_percentage: number | null;
  status: string;
  support_document_path: string | null;
  support_document_name: string | null;
  support_document_mime: string | null;
  support_document_size: number | null;
  reported_by: string | null;
  reported_by_name: string | null;
  reviewed_by: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  alerts: string[];
  months_to_pension: number | null;
}

type StabilityCaseRow = Omit<StabilityCase, 'alerts' | 'months_to_pension'>;

interface EmployeeForCase {
  id: string;
  site_id: string;
  site_name: string;
  employee_name: string;
  document_number: string;
}

const CASE_SELECT = `c.id, c.employee_id,
  trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
  e.document_number,
  e.site_id, s.name AS site_name,
  e.area_id, a.name AS area_name,
  e.position_id, p.name AS position_name,
  c.case_type, t.label AS case_label, t.requires_support,
  c.title, c.description,
  c.start_date::text, c.expected_end_date::text,
  c.protection_start_date::text, c.protection_end_date::text,
  c.pregnancy_due_date::text, c.pension_expected_date::text,
  c.disability_type, c.disability_percentage::float8,
  c.status,
  c.support_document_path, c.support_document_name,
  c.support_document_mime, c.support_document_size::int,
  c.reported_by, coalesce(rm.full_name, rm.email) AS reported_by_name,
  c.reviewed_by, coalesce(vm.full_name, vm.email) AS reviewed_by_name,
  c.reviewed_at::text, c.review_notes, c.metadata,
  c.created_at::text, c.updated_at::text`;

const CASE_FROM = `FROM hr.labor_stability_cases c
  JOIN hr.employees e ON e.id = c.employee_id AND e.tenant_id = c.tenant_id
  JOIN core.sites s ON s.id = e.site_id
  LEFT JOIN core.areas a ON a.id = e.area_id AND a.deleted_at IS NULL
  LEFT JOIN core.positions p ON p.id = e.position_id AND p.deleted_at IS NULL
  JOIN hr.labor_stability_types t ON t.code = c.case_type
  LEFT JOIN core.memberships rm
    ON rm.user_id = c.reported_by AND rm.tenant_id = c.tenant_id
  LEFT JOIN core.memberships vm
    ON vm.user_id = c.reviewed_by AND vm.tenant_id = c.tenant_id`;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysUntil(date: string | null): number | null {
  if (!date) return null;
  const target = new Date(`${date}T00:00:00Z`).getTime();
  if (Number.isNaN(target)) return null;
  return Math.ceil((target - new Date(`${today()}T00:00:00Z`).getTime()) / 86_400_000);
}

function addMonths(date: string, months: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCMonth(value.getUTCMonth() + months);
  return value.toISOString().slice(0, 10);
}

function monthsUntil(date: string | null): number | null {
  const days = daysUntil(date);
  if (days === null) return null;
  return Math.max(0, Math.round(days / 30.44));
}

function enrichCase(row: StabilityCaseRow): StabilityCase {
  const alerts: string[] = [];
  if (row.status === 'reported' || row.status === 'under_review') {
    alerts.push('Pendiente de revisión');
  }
  if (row.requires_support && !row.support_document_path) {
    alerts.push('Soporte pendiente');
  }
  const dueIn = daysUntil(row.pregnancy_due_date);
  if (dueIn !== null && dueIn >= 0 && dueIn <= 45) {
    alerts.push(`Parto próximo (${dueIn} días)`);
  }
  const protectionIn = daysUntil(row.protection_end_date);
  if (protectionIn !== null && protectionIn >= 0 && protectionIn <= 30) {
    alerts.push(`Protección por vencer (${protectionIn} días)`);
  }
  const pensionMonths = monthsUntil(row.pension_expected_date);
  if (pensionMonths !== null && pensionMonths <= 36) {
    alerts.push('Pre-pensionado (≤ 3 años)');
  }
  if (row.status === 'protected' && !row.protection_end_date) {
    alerts.push('Protección activa sin fecha de cierre');
  }
  return {
    ...row,
    months_to_pension: pensionMonths,
    alerts,
  };
}

function summarize(items: StabilityCase[]) {
  const activeStatuses = new Set(['reported', 'under_review', 'protected']);
  const active = items.filter((item) => activeStatuses.has(item.status));
  return {
    total: items.length,
    active: active.length,
    pregnancy: active.filter((item) =>
      ['embarazo', 'lactancia'].includes(item.case_type),
    ).length,
    prepension: active.filter((item) => item.case_type === 'prepensionado').length,
    disability: active.filter((item) => item.case_type === 'discapacidad').length,
    pending_review: items.filter((item) =>
      ['reported', 'under_review'].includes(item.status),
    ).length,
    ending_soon: active.filter((item) => {
      const days = daysUntil(item.protection_end_date);
      return days !== null && days >= 0 && days <= 30;
    }).length,
    support_pending: items.filter(
      (item) => item.requires_support && !item.support_document_path,
    ).length,
  };
}

async function assertType(
  client: PoolClient,
  caseType: string,
): Promise<StabilityType> {
  const result = await client.query<StabilityType>(
    `SELECT code, label, description, legal_basis, default_duration_days,
            requires_support, sort_order
       FROM hr.labor_stability_types
      WHERE code = $1 AND is_active`,
    [caseType],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('bad_request', 'El tipo de caso no existe', 400);
  }
  return row;
}

async function fetchEmployeeForCase(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
): Promise<EmployeeForCase> {
  const result = await client.query<EmployeeForCase>(
    `SELECT e.id, e.site_id, s.name AS site_name,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS employee_name,
            e.document_number
       FROM hr.employees e
       JOIN core.sites s ON s.id = e.site_id
      WHERE e.id = $1
        AND e.tenant_id = $2
        AND e.deleted_at IS NULL
        AND e.employment_status NOT IN ('terminated', 'inactive')`,
    [employeeId, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Colaborador no encontrado', 404);
  }
  return row;
}

async function resolveOwnEmployeeId(
  client: PoolClient,
  actor: StabilityActor,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `SELECT e.id
       FROM hr.employees e
      WHERE e.tenant_id = $1
        AND e.user_id = $2
        AND e.deleted_at IS NULL
      ORDER BY e.created_at
      LIMIT 1`,
    [actor.tenantId, actor.userId],
  );
  const employeeId = result.rows[0]?.id;
  if (!employeeId) {
    throw new AppError(
      'not_found',
      'Tu usuario no está vinculado a un colaborador de la empresa',
      404,
    );
  }
  return employeeId;
}

export async function listStabilityTypes(pool: Pool, actor: StabilityActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const result = await client.query<StabilityType>(
        `SELECT code, label, description, legal_basis, default_duration_days,
                requires_support, sort_order
           FROM hr.labor_stability_types
          WHERE is_active
          ORDER BY sort_order, label`,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listStabilityCases(
  pool: Pool,
  actor: StabilityActor,
  filters: {
    status?: string;
    caseType?: string;
    employeeId?: string;
    siteId?: string;
    search?: string;
  },
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const params: unknown[] = [actor.tenantId];
      const where = ['c.tenant_id = $1', 'c.deleted_at IS NULL'];
      if (filters.status) {
        params.push(filters.status);
        where.push(`c.status = $${params.length}`);
      }
      if (filters.caseType) {
        params.push(filters.caseType);
        where.push(`c.case_type = $${params.length}`);
      }
      if (filters.employeeId) {
        params.push(filters.employeeId);
        where.push(`c.employee_id = $${params.length}`);
      }
      if (filters.siteId) {
        params.push(filters.siteId);
        where.push(`e.site_id = $${params.length}`);
      }
      if (filters.search) {
        params.push(`%${filters.search}%`);
        where.push(
          `(e.first_name || ' ' || coalesce(e.last_name, '') || ' ' ||
            e.document_number) ILIKE $${params.length}`,
        );
      }
      const result = await client.query<StabilityCaseRow>(
        `SELECT ${CASE_SELECT}
           ${CASE_FROM}
          WHERE ${where.join(' AND ')}
          ORDER BY
            CASE c.status
              WHEN 'protected' THEN 1
              WHEN 'under_review' THEN 2
              WHEN 'reported' THEN 3
              ELSE 4
            END,
            c.protection_end_date NULLS LAST,
            c.created_at DESC`,
        params,
      );
      const items = result.rows.map(enrichCase);
      return { items, summary: summarize(items) };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listMyStabilityCases(
  pool: Pool,
  actor: StabilityActor,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const employeeId = await resolveOwnEmployeeId(client, actor);
      const result = await client.query<StabilityCaseRow>(
        `SELECT ${CASE_SELECT}
           ${CASE_FROM}
          WHERE c.tenant_id = $1
            AND c.employee_id = $2
            AND c.deleted_at IS NULL
          ORDER BY c.created_at DESC`,
        [actor.tenantId, employeeId],
      );
      return { items: result.rows.map(enrichCase) };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function insertCase(
  client: PoolClient,
  actor: StabilityActor,
  employee: EmployeeForCase,
  input: CreateStabilityCaseInput,
): Promise<string> {
  const type = await assertType(client, input.case_type);
  const startDate = input.start_date ?? today();
  const protectionStart = input.protection_start_date ?? startDate;
  let protectionEnd = input.protection_end_date ?? null;
  if (!protectionEnd && input.case_type === 'embarazo' && input.pregnancy_due_date) {
    protectionEnd = addMonths(input.pregnancy_due_date, 3);
  }
  if (!protectionEnd && input.case_type === 'prepensionado') {
    protectionEnd = input.pension_expected_date ?? null;
  }
  if (input.support_document_path) {
    assertTenantStoragePath(
      actor.tenantId,
      input.support_document_path,
      `${actor.tenantId}/${employee.site_id}/${employee.id}/`,
    );
  }
  if (input.expected_end_date && input.expected_end_date < startDate) {
    throw new AppError(
      'bad_request',
      'La fecha de fin no puede ser anterior a la fecha de inicio',
      400,
    );
  }
  if (protectionEnd && protectionEnd < protectionStart) {
    throw new AppError(
      'bad_request',
      'La fecha de protección no puede ser anterior al inicio',
      400,
    );
  }
  const result = await client.query<{ id: string }>(
    `INSERT INTO hr.labor_stability_cases
       (tenant_id, employee_id, case_type, title, description, start_date,
        expected_end_date, protection_start_date, protection_end_date,
        pregnancy_due_date, pension_expected_date, disability_type,
        disability_percentage, support_document_path, support_document_name,
        support_document_mime, support_document_size, reported_by, metadata)
     VALUES ($1,$2,$3,$4,$5,$6::date,$7::date,$8::date,$9::date,
             $10::date,$11::date,$12,$13,$14,$15,$16,$17,$18,$19::jsonb)
     RETURNING id`,
    [
      actor.tenantId,
      employee.id,
      type.code,
      input.title ?? null,
      input.description ?? null,
      startDate,
      input.expected_end_date ?? null,
      protectionStart,
      protectionEnd,
      input.pregnancy_due_date ?? null,
      input.pension_expected_date ?? null,
      input.disability_type ?? null,
      input.disability_percentage ?? null,
      input.support_document_path ?? null,
      input.support_document_name ?? null,
      input.support_document_mime ?? null,
      input.support_document_size ?? null,
      actor.userId,
      JSON.stringify(input.metadata ?? {}),
    ],
  );
  return result.rows[0]!.id;
}

export async function createStabilityCase(
  pool: Pool,
  actor: StabilityActor,
  input: CreateStabilityCaseInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      if (!input.employee_id) {
        throw new AppError('bad_request', 'Selecciona el colaborador', 400);
      }
      const employee = await fetchEmployeeForCase(
        client,
        actor.tenantId,
        input.employee_id,
      );
      const id = await insertCase(client, actor, employee, input);
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createMyStabilityCase(
  pool: Pool,
  actor: StabilityActor,
  input: CreateStabilityCaseInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const employeeId = await resolveOwnEmployeeId(client, actor);
      const employee = await fetchEmployeeForCase(client, actor.tenantId, employeeId);
      const id = await insertCase(client, actor, employee, input);
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function fetchCaseForUpdate(
  client: PoolClient,
  tenantId: string,
  id: string,
): Promise<{
  id: string;
  employee_id: string;
  case_type: string;
  status: string;
  support_document_path: string | null;
  reviewed_by: string | null;
}> {
  const result = await client.query<{
    id: string;
    employee_id: string;
    case_type: string;
    status: string;
    support_document_path: string | null;
    reviewed_by: string | null;
  }>(
    `SELECT id, employee_id, case_type, status, support_document_path, reviewed_by
       FROM hr.labor_stability_cases
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [id, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Caso de estabilidad no encontrado', 404);
  }
  return row;
}

export async function updateStabilityCase(
  pool: Pool,
  actor: StabilityActor,
  id: string,
  input: UpdateStabilityCaseInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const current = await fetchCaseForUpdate(client, actor.tenantId, id);
      const employee = await fetchEmployeeForCase(
        client,
        actor.tenantId,
        current.employee_id,
      );
      const caseType = input.case_type ?? current.case_type;
      await assertType(client, caseType);
      if (input.support_document_path) {
        assertTenantStoragePath(
          actor.tenantId,
          input.support_document_path,
          `${actor.tenantId}/${employee.site_id}/${employee.id}/`,
        );
      }
      const status = input.status ?? current.status;
      const reviewed = status !== current.status || current.reviewed_by !== null;
      const reviewedBy = reviewed ? actor.userId : null;
      const reviewedAt = reviewed ? new Date().toISOString() : null;
      await client.query(
        `UPDATE hr.labor_stability_cases
            SET case_type = $3,
                title = COALESCE($4, title),
                description = COALESCE($5, description),
                start_date = COALESCE($6::date, start_date),
                expected_end_date = COALESCE($7::date, expected_end_date),
                protection_start_date = COALESCE($8::date, protection_start_date),
                protection_end_date = COALESCE($9::date, protection_end_date),
                pregnancy_due_date = COALESCE($10::date, pregnancy_due_date),
                pension_expected_date = COALESCE($11::date, pension_expected_date),
                disability_type = COALESCE($12, disability_type),
                disability_percentage = COALESCE($13, disability_percentage),
                status = $14,
                support_document_path = COALESCE($15, support_document_path),
                support_document_name = COALESCE($16, support_document_name),
                support_document_mime = COALESCE($17, support_document_mime),
                support_document_size = COALESCE($18, support_document_size),
                review_notes = COALESCE($19, review_notes),
                reviewed_by = COALESCE($20, reviewed_by),
                reviewed_at = COALESCE($21::timestamptz, reviewed_at),
                metadata = COALESCE($22::jsonb, metadata),
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [
          id,
          actor.tenantId,
          caseType,
          input.title ?? null,
          input.description ?? null,
          input.start_date ?? null,
          input.expected_end_date ?? null,
          input.protection_start_date ?? null,
          input.protection_end_date ?? null,
          input.pregnancy_due_date ?? null,
          input.pension_expected_date ?? null,
          input.disability_type ?? null,
          input.disability_percentage ?? null,
          status,
          input.support_document_path ?? null,
          input.support_document_name ?? null,
          input.support_document_mime ?? null,
          input.support_document_size ?? null,
          input.review_notes ?? null,
          reviewedBy,
          reviewedAt,
          input.metadata ? JSON.stringify(input.metadata) : null,
        ],
      );
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateMyStabilityCase(
  pool: Pool,
  actor: StabilityActor,
  id: string,
  input: UpdateMyStabilityCaseInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const employeeId = await resolveOwnEmployeeId(client, actor);
      const current = await fetchCaseForUpdate(client, actor.tenantId, id);
      if (current.employee_id !== employeeId) {
        throw new AppError('not_found', 'Caso de estabilidad no encontrado', 404);
      }
      if (!['reported', 'under_review'].includes(current.status)) {
        throw new AppError(
          'conflict',
          'El caso ya fue revisado y no se puede modificar desde el portal',
          409,
        );
      }
      const employee = await fetchEmployeeForCase(
        client,
        actor.tenantId,
        employeeId,
      );
      if (input.support_document_path) {
        assertTenantStoragePath(
          actor.tenantId,
          input.support_document_path,
          `${actor.tenantId}/${employee.site_id}/${employee.id}/`,
        );
      }
      await client.query(
        `UPDATE hr.labor_stability_cases
            SET title = COALESCE($3, title),
                description = COALESCE($4, description),
                start_date = COALESCE($5::date, start_date),
                expected_end_date = COALESCE($6::date, expected_end_date),
                protection_start_date = COALESCE($7::date, protection_start_date),
                protection_end_date = COALESCE($8::date, protection_end_date),
                pregnancy_due_date = COALESCE($9::date, pregnancy_due_date),
                pension_expected_date = COALESCE($10::date, pension_expected_date),
                disability_type = COALESCE($11, disability_type),
                disability_percentage = COALESCE($12, disability_percentage),
                support_document_path = COALESCE($13, support_document_path),
                support_document_name = COALESCE($14, support_document_name),
                support_document_mime = COALESCE($15, support_document_mime),
                support_document_size = COALESCE($16, support_document_size),
                metadata = COALESCE($17::jsonb, metadata),
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [
          id,
          actor.tenantId,
          input.title ?? null,
          input.description ?? null,
          input.start_date ?? null,
          input.expected_end_date ?? null,
          input.protection_start_date ?? null,
          input.protection_end_date ?? null,
          input.pregnancy_due_date ?? null,
          input.pension_expected_date ?? null,
          input.disability_type ?? null,
          input.disability_percentage ?? null,
          input.support_document_path ?? null,
          input.support_document_name ?? null,
          input.support_document_mime ?? null,
          input.support_document_size ?? null,
          input.metadata ? JSON.stringify(input.metadata) : null,
        ],
      );
      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteStabilityCase(
  pool: Pool,
  actor: StabilityActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const result = await client.query(
        `UPDATE hr.labor_stability_cases
            SET deleted_at = now(), updated_at = now()
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Caso de estabilidad no encontrado', 404);
      }
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listStabilityCasesForEmployee(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
): Promise<StabilityCase[]> {
  const result = await client.query<StabilityCaseRow>(
    `SELECT ${CASE_SELECT}
       ${CASE_FROM}
      WHERE c.tenant_id = $1
        AND c.employee_id = $2
        AND c.deleted_at IS NULL
      ORDER BY c.created_at DESC`,
    [tenantId, employeeId],
  );
  return result.rows.map(enrichCase);
}
