import type { Pool, PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import {
  deleteAuthUser,
  setAuthUserPassword,
  upsertAuthUser,
} from '../../../lib/auth-admin.js';
import { createSignedUrlForPath } from '../storage/service.js';
import { getEmployeeSociodemographic } from './sociodemographic-service.js';
import { listStabilityCasesForEmployee } from './stability-service.js';
import type {
  CreateEmployeeInput,
  EmployeePhotoInput,
  RegisterEmployeeDocumentInput,
  RehireEmployeeInput,
  TerminateEmployeeInput,
  UpdateEmployeeInput,
} from './schemas.js';

export interface EmployeeActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export type EmploymentStatus =
  | 'active'
  | 'on_leave'
  | 'suspended'
  | 'terminated'
  | 'inactive';

export interface EmployeeSummary {
  id: string;
  site_id: string;
  site_name: string;
  first_name: string;
  last_name: string | null;
  document_type: string;
  document_number: string;
  email: string | null;
  phone: string | null;
  hire_date: string | null;
  employment_status: EmploymentStatus;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  job_profile_id: string | null;
  job_profile_name: string | null;
  coordinator_employee_id: string | null;
  coordinator_name: string | null;
  user_id: string | null;
  membership_status: string | null;
  pending_requirements: number;
  has_auth_user: boolean;
  termination_date: string | null;
  termination_reason: string | null;
  created_at: Date;
}

export interface EmployeeProfileRequirement {
  id: string;
  name: string;
  kind: string;
  description: string | null;
  is_required: boolean;
  validity_months: number | null;
  sort_order: number;
  document_id: string | null;
  file_name: string | null;
  storage_path: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_at: Date | null;
  issued_at: string | null;
  expires_at: string | null;
  expiry_status: 'pending' | 'date_pending' | 'valid' | 'expiring' | 'expired';
}

export interface EmployeeContract {
  id: string;
  contract_number: string | null;
  contract_type: string;
  contract_type_code: string | null;
  contract_type_name: string | null;
  provider_name: string | null;
  start_date: string;
  end_date: string | null;
  base_salary_cop: number | null;
  status: string;
  document_path: string | null;
  created_at: Date;
}

export interface EmployeeLifecycleEvent {
  id: string;
  event_type: string;
  event_date: string;
  contract_id: string | null;
  site_name: string | null;
  area_name: string | null;
  position_name: string | null;
  base_salary_cop: number | null;
  reason: string | null;
  notes: string | null;
  created_at: Date;
}

export interface EmployeeInductionCertificate {
  id: string;
  course_title: string;
  kind: string;
  certificate_number: string;
  score: number;
  issued_at: string;
  expires_at: string | null;
  file_path: string | null;
}

export interface EmployeeShiftReadiness {
  ready: boolean;
  blockers: Array<{ code: string; label: string }>;
}

export interface EmployeeDiscAssessment {
  id: string;
  profile_code: string;
  profile_name: string;
  scores: Record<string, unknown>;
  score: number | null;
  interpretation: string | null;
  strengths: string | null;
  risks: string | null;
  recommendation: 'advance' | 'hold' | 'reject' | null;
  interpreted_by_name: string | null;
  interpreted_at: string | null;
  completed_at: string;
}

export interface EmployeeProfile {
  employee: {
    id: string;
    first_name: string;
    last_name: string | null;
    email: string | null;
    site_id: string;
    site_name: string;
    employment_status: EmploymentStatus;
    job_profile_id: string | null;
    termination_date: string | null;
    termination_reason: string | null;
    photo_path: string | null;
    photo_file_name: string | null;
  };
  profile: {
    id: string;
    name: string;
    description: string | null;
    pdf_path: string | null;
    pdf_file_name: string | null;
  } | null;
  requirements: EmployeeProfileRequirement[];
  contracts: EmployeeContract[];
  lifecycle: EmployeeLifecycleEvent[];
  sociodemographic: Awaited<ReturnType<typeof getEmployeeSociodemographic>>;
  stability_cases: Awaited<ReturnType<typeof listStabilityCasesForEmployee>>;
  disc_assessments: EmployeeDiscAssessment[];
  induction_certificates: EmployeeInductionCertificate[];
  shift_readiness: EmployeeShiftReadiness;
}

type EmployeeRow = EmployeeSummary;

interface EmployeeBasicRow {
  id: string;
  first_name: string;
  last_name: string | null;
  email: string | null;
  site_id: string;
  site_name: string;
  job_profile_id: string | null;
  user_id: string | null;
  employment_status: EmploymentStatus;
  termination_date: string | null;
  termination_reason: string | null;
  photo_path: string | null;
  photo_file_name: string | null;
}

interface ProfileRow {
  id: string;
  name: string;
  description: string | null;
  pdf_path: string | null;
  pdf_file_name: string | null;
}

const EMPLOYEE_SELECT = `e.id, e.site_id, s.name AS site_name,
  e.first_name, e.last_name,
  e.document_type::text AS document_type, e.document_number,
  e.email::text AS email, e.phone, e.hire_date::text AS hire_date,
  e.employment_status::text AS employment_status,
  e.termination_date::text AS termination_date,
  e.termination_reason,
  e.area_id, ar.name AS area_name,
  e.position_id, pos.name AS position_name,
  e.job_profile_id, jp.name AS job_profile_name,
  e.coordinator_employee_id,
  NULLIF(
    COALESCE(coord.first_name, '') || ' ' || COALESCE(coord.last_name, ''),
    ''
  ) AS coordinator_name,
  e.user_id,
  app.employee_membership_status(e.tenant_id, e.id) AS membership_status,
  (
    SELECT count(*)::int
      FROM hr.job_profile_requirements r
     WHERE r.job_profile_id = e.job_profile_id
       AND r.deleted_at IS NULL
       AND r.is_required
       AND NOT EXISTS (
         SELECT 1
           FROM hr.employee_documents d
          WHERE d.employee_id = e.id
            AND d.requirement_id = r.id
            AND d.deleted_at IS NULL
       )
  ) AS pending_requirements,
  (app.auth_user_id_by_email(e.email::text) IS NOT NULL) AS has_auth_user,
  e.created_at`;

const EMPLOYEE_FROM = `FROM hr.employees e
  JOIN core.sites s ON s.id = e.site_id
  LEFT JOIN core.areas ar ON ar.id = e.area_id AND ar.deleted_at IS NULL
  LEFT JOIN core.positions pos ON pos.id = e.position_id AND pos.deleted_at IS NULL
  LEFT JOIN hr.job_profiles jp
    ON jp.id = e.job_profile_id AND jp.deleted_at IS NULL
  LEFT JOIN hr.employees coord
    ON coord.id = e.coordinator_employee_id AND coord.deleted_at IS NULL`;

function employeeName(employee: {
  first_name: string;
  last_name: string | null;
}): string {
  return `${employee.first_name} ${employee.last_name ?? ''}`.trim();
}

async function assertProfileExists(
  client: PoolClient,
  tenantId: string,
  profileId: string,
): Promise<{ id: string; name: string }> {
  const result = await client.query<{ id: string; name: string }>(
    `SELECT id, name
       FROM hr.job_profiles
      WHERE id = $1
        AND tenant_id = $2
        AND deleted_at IS NULL`,
    [profileId, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError(
      'bad_request',
      'El perfil de cargo indicado no existe en la empresa',
      400,
    );
  }
  return row;
}

async function assertSiteExists(
  client: PoolClient,
  tenantId: string,
  siteId: string,
): Promise<void> {
  const result = await client.query<{ id: string }>(
    `SELECT id
       FROM core.sites
      WHERE id = $1
        AND tenant_id = $2
        AND status = 'active' AND deleted_at IS NULL`,
    [siteId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError(
      'bad_request',
      'La sede indicada no existe o está inactiva',
      400,
    );
  }
}

async function resolveRehireProfile(
  client: PoolClient,
  tenantId: string,
  input: {
    siteId: string;
    areaId?: string | null;
    positionId: string;
    jobProfileId?: string | null;
  },
): Promise<string | null> {
  await assertSiteExists(client, tenantId, input.siteId);

  if (input.areaId) {
    const area = await client.query<{ id: string; site_id: string | null }>(
      `SELECT id, site_id
         FROM core.areas
        WHERE id = $1 AND tenant_id = $2 AND status = 'active' AND deleted_at IS NULL`,
      [input.areaId, tenantId],
    );
    const row = area.rows[0];
    if (!row) {
      throw new AppError('bad_request', 'El área indicada no existe o está inactiva', 400);
    }
    if (row.site_id && row.site_id !== input.siteId) {
      throw new AppError(
        'bad_request',
        'El área indicada no pertenece a la sede seleccionada',
        400,
      );
    }
  }

  const position = await client.query<{
    id: string;
    status: string;
  }>(
    `SELECT id, status::text AS status
       FROM core.positions
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [input.positionId, tenantId],
  );
  const positionRow = position.rows[0];
  if (!positionRow || positionRow.status !== 'active') {
    throw new AppError(
      'bad_request',
      'El cargo indicado no existe o está inactivo',
      400,
    );
  }

  if (input.jobProfileId) {
    const selected = await client.query(
      `SELECT 1 FROM hr.job_profiles
        WHERE id = $1 AND tenant_id = $2 AND position_id = $3
          AND is_active AND deleted_at IS NULL`,
      [input.jobProfileId, tenantId, input.positionId],
    );
    if (!selected.rowCount) {
      throw new AppError('bad_request', 'El perfil no está activo o no corresponde al cargo de reingreso.', 400);
    }
    return input.jobProfileId;
  }

  const profile = await client.query<{ id: string }>(
    `SELECT id
       FROM hr.job_profiles
      WHERE tenant_id = $1
        AND position_id = $2
        AND is_active
        AND deleted_at IS NULL
      ORDER BY updated_at DESC, id
      LIMIT 1`,
    [tenantId, input.positionId],
  );
  return profile.rows[0]?.id ?? null;
}

async function assertCoordinatorExists(
  client: PoolClient,
  tenantId: string,
  coordinatorId: string,
  employeeId?: string,
): Promise<void> {
  if (employeeId && coordinatorId === employeeId) {
    throw new AppError(
      'bad_request',
      'Un colaborador no puede ser su propio coordinador',
      400,
    );
  }

  const result = await client.query<{ id: string }>(
    `SELECT id
       FROM hr.employees
      WHERE id = $1
        AND tenant_id = $2
        AND deleted_at IS NULL`,
    [coordinatorId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError(
      'bad_request',
      'El coordinador indicado no existe en la empresa',
      400,
    );
  }
}

async function fetchEmployee(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
): Promise<EmployeeRow> {
  const result = await client.query<EmployeeRow>(
    `SELECT ${EMPLOYEE_SELECT}
     ${EMPLOYEE_FROM}
     WHERE e.id = $1
       AND e.tenant_id = $2
       AND e.deleted_at IS NULL`,
    [employeeId, tenantId],
  );

  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Colaborador no encontrado', 404);
  }
  return row;
}

export async function listEmployees(
  pool: Pool,
  filters: { search?: string; siteId?: string },
  actor: EmployeeActor,
): Promise<{ items: EmployeeSummary[]; total: number }> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId ?? '',
      );

      const result = await client.query<EmployeeRow>(
        `SELECT ${EMPLOYEE_SELECT}
         ${EMPLOYEE_FROM}
         WHERE e.tenant_id = $1
           AND e.deleted_at IS NULL
           AND ($2::uuid IS NULL OR e.site_id = $2)
           AND (
             $3::text IS NULL
             OR (
               e.first_name || ' ' || COALESCE(e.last_name, '') || ' ' ||
               e.document_number || ' ' || COALESCE(e.email::text, '')
             ) ILIKE '%' || $3 || '%'
           )
         ORDER BY e.first_name, e.last_name`,
        [
          actor.tenantId,
          filters.siteId ?? null,
          filters.search?.trim() || null,
        ],
      );

      return { items: result.rows, total: result.rows.length };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createEmployee(
  pool: Pool,
  input: CreateEmployeeInput,
  actor: EmployeeActor,
): Promise<EmployeeSummary> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId ?? '',
      );

      if (input.job_profile_id) {
        await assertProfileExists(client, actor.tenantId, input.job_profile_id);
      }
      if (input.coordinator_employee_id) {
        await assertCoordinatorExists(
          client,
          actor.tenantId,
          input.coordinator_employee_id,
        );
      }
      await assertSiteExists(client, actor.tenantId, input.site_id);

      if (input.employment_status === 'terminated') {
        throw new AppError(
          'bad_request',
          'Un colaborador nuevo no puede crearse desvinculado; usa el ciclo de egreso cuando corresponda',
          400,
        );
      }

      const duplicate = await client.query<{ id: string }>(
        `SELECT id
           FROM hr.employees
          WHERE tenant_id = $1
            AND document_type = $2::app.document_type
            AND document_number = $3
            AND deleted_at IS NULL`,
        [actor.tenantId, input.document_type, input.document_number],
      );
      if (duplicate.rowCount && duplicate.rowCount > 0) {
        throw new AppError(
          'conflict',
          'Ya existe un colaborador con ese tipo y número de documento',
          409,
        );
      }

      const result = await client.query<{ id: string }>(
        `INSERT INTO hr.employees
           (tenant_id, site_id, area_id, position_id, job_profile_id, coordinator_employee_id,
            document_type, document_number, first_name, last_name, email,
            phone, hire_date, employment_status, created_by, updated_by)
         VALUES (
           $1, $2, $3, $4, $5, $6, $7::app.document_type, $8, $9, $10, $11,
           $12, $13, $14::app.employment_status, $15, $15
         )
         RETURNING id`,
        [
          actor.tenantId,
          input.site_id,
          input.area_id ?? null,
          input.position_id ?? null,
          input.job_profile_id ?? null,
          input.coordinator_employee_id ?? null,
          input.document_type,
          input.document_number,
          input.first_name,
          input.last_name ?? null,
          input.email ?? null,
          input.phone ?? null,
          input.hire_date ?? null,
          input.employment_status,
          actor.userId,
        ],
      );

      const employeeId = result.rows[0]!.id;
      await client.query(
        `INSERT INTO hr.employee_lifecycle_events
           (tenant_id, employee_id, event_type, event_date, site_id, area_id,
            position_id, job_profile_id, created_by)
         SELECT tenant_id, id, 'hire', COALESCE($3::date, CURRENT_DATE),
                site_id, area_id, position_id, job_profile_id, $4
           FROM hr.employees
          WHERE id = $2 AND tenant_id = $1`,
        [
          actor.tenantId,
          employeeId,
          input.hire_date ?? null,
          actor.userId,
        ],
      );

      return fetchEmployee(client, actor.tenantId, employeeId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateEmployee(
  pool: Pool,
  employeeId: string,
  input: UpdateEmployeeInput,
  actor: EmployeeActor,
): Promise<EmployeeSummary> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId ?? '',
      );

      const existing = await fetchEmployee(client, actor.tenantId, employeeId);

      if (input.employment_status !== undefined) {
        if (
          input.employment_status === 'terminated' &&
          existing.employment_status !== 'terminated'
        ) {
          throw new AppError(
            'bad_request',
            'Para desvincular al colaborador usa la acción Egresar, que cierra el contrato y suspende el acceso',
            400,
          );
        }
        if (
          existing.employment_status === 'terminated' &&
          input.employment_status !== 'terminated'
        ) {
          throw new AppError(
            'bad_request',
            'Para reactivar a un colaborador desvinculado usa la acción Reingresar con un nuevo contrato',
            400,
          );
        }
      }

      if (input.job_profile_id) {
        await assertProfileExists(client, actor.tenantId, input.job_profile_id);
      }
      if (input.coordinator_employee_id) {
        await assertCoordinatorExists(
          client,
          actor.tenantId,
          input.coordinator_employee_id,
          employeeId,
        );
      }
      if (input.site_id) {
        await assertSiteExists(client, actor.tenantId, input.site_id);
      }

      if (input.document_number || input.document_type) {
        const duplicate = await client.query<{ id: string }>(
          `SELECT id
             FROM hr.employees
            WHERE tenant_id = $1
              AND document_type = $2::app.document_type
              AND document_number = $3
              AND id <> $4
              AND deleted_at IS NULL`,
          [
            actor.tenantId,
            input.document_type ?? existing.document_type,
            input.document_number ?? existing.document_number,
            employeeId,
          ],
        );
        if (duplicate.rowCount && duplicate.rowCount > 0) {
          throw new AppError(
            'conflict',
            'Ya existe otro colaborador con ese tipo y número de documento',
            409,
          );
        }
      }

      const sets: string[] = [];
      const values: unknown[] = [];
      const add = (column: string, value: unknown): void => {
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      };

      if (input.site_id !== undefined) add('site_id', input.site_id);
      if (input.first_name !== undefined) add('first_name', input.first_name);
      if (input.last_name !== undefined) add('last_name', input.last_name);
      if (input.document_type !== undefined) {
        values.push(input.document_type);
        sets.push(`document_type = $${values.length}::app.document_type`);
      }
      if (input.document_number !== undefined) {
        add('document_number', input.document_number);
      }
      if (input.email !== undefined) add('email', input.email);
      if (input.phone !== undefined) add('phone', input.phone);
      if (input.hire_date !== undefined) add('hire_date', input.hire_date);
      if (input.area_id !== undefined) add('area_id', input.area_id);
      if (input.position_id !== undefined) add('position_id', input.position_id);
      if (input.job_profile_id !== undefined) {
        add('job_profile_id', input.job_profile_id);
      }
      if (input.coordinator_employee_id !== undefined) {
        add('coordinator_employee_id', input.coordinator_employee_id);
      }
      if (input.employment_status !== undefined) {
        values.push(input.employment_status);
        sets.push(
          `employment_status = $${values.length}::app.employment_status`,
        );
      }

      values.push(actor.userId);
      sets.push(`updated_by = $${values.length}`);
      values.push(employeeId);
      const idParam = values.length;
      values.push(actor.tenantId);
      const tenantParam = values.length;

      await client.query(
        `UPDATE hr.employees
            SET ${sets.join(', ')}, updated_at = now()
          WHERE id = $${idParam}
            AND tenant_id = $${tenantParam}`,
        values,
      );

      const profileChanged =
        input.job_profile_id !== undefined &&
        input.job_profile_id !== existing.job_profile_id;

      if (profileChanged && input.job_profile_id) {
        const employee = await fetchEmployee(
          client,
          actor.tenantId,
          employeeId,
        );
        if (employee.user_id && employee.job_profile_name) {
          await client.query(
            `INSERT INTO hr.notifications
               (tenant_id, recipient_user_id, kind, title, message,
                entity_type, entity_id)
             VALUES ($1, $2, 'job_profile.assigned', $3, $4, 'employee', $5)`,
            [
              actor.tenantId,
              employee.user_id,
              'Perfil de cargo asignado',
              `Se te asignó el perfil "${employee.job_profile_name}". Ingresa a Mi perfil para revisar y cargar los documentos requeridos.`,
              employeeId,
            ],
          );
        }
      }

      return fetchEmployee(client, actor.tenantId, employeeId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function resolveOwnEmployeeId(
  client: PoolClient,
  actor: EmployeeActor,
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

async function fetchEmployeeBasic(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
): Promise<EmployeeBasicRow> {
  const result = await client.query<EmployeeBasicRow>(
    `SELECT e.id, e.first_name, e.last_name, e.email::text AS email,
            e.site_id, s.name AS site_name, e.job_profile_id, e.user_id,
            e.employment_status::text AS employment_status,
            e.termination_date::text AS termination_date,
            e.termination_reason, e.photo_path, e.photo_file_name
       FROM hr.employees e
       JOIN core.sites s ON s.id = e.site_id
      WHERE e.id = $1
        AND e.tenant_id = $2
        AND e.deleted_at IS NULL`,
    [employeeId, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Colaborador no encontrado', 404);
  }
  return row;
}

async function buildEmployeeProfile(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
): Promise<EmployeeProfile> {
  const employee = await fetchEmployeeBasic(client, tenantId, employeeId);

  let profile: ProfileRow | null = null;
  if (employee.job_profile_id) {
    const profileResult = await client.query<ProfileRow>(
      `SELECT id, name, description, pdf_path, pdf_file_name
         FROM hr.job_profiles
        WHERE id = $1
          AND tenant_id = $2
          AND deleted_at IS NULL`,
      [employee.job_profile_id, tenantId],
    );
    profile = profileResult.rows[0] ?? null;
  }

  let requirements: EmployeeProfileRequirement[] = [];
  if (profile) {
    const requirementsResult = await client.query<EmployeeProfileRequirement>(
      `SELECT r.id, r.name, r.kind::text AS kind, r.description,
              r.is_required, r.validity_months, r.sort_order,
              d.id AS document_id, d.file_name, d.storage_path,
              d.mime_type, d.size_bytes::int AS size_bytes,
              d.created_at AS uploaded_at,
              d.issued_at::text AS issued_at,
              d.computed_expiry::text AS expires_at,
              CASE
                WHEN d.id IS NULL THEN 'pending'
                WHEN r.validity_months IS NOT NULL
                  AND d.issued_at IS NULL
                  AND d.computed_expiry IS NULL THEN 'date_pending'
                WHEN d.computed_expiry IS NULL THEN 'valid'
                WHEN d.computed_expiry < current_date THEN 'expired'
                WHEN d.computed_expiry <= current_date + 30 THEN 'expiring'
                ELSE 'valid'
              END AS expiry_status
         FROM hr.job_profile_requirements r
         LEFT JOIN LATERAL (
           SELECT ed.id, ed.file_name, ed.storage_path, ed.mime_type,
                  ed.size_bytes, ed.created_at, ed.issued_at,
                  COALESCE(
                    ed.expires_at,
                    CASE
                      WHEN r.validity_months IS NOT NULL
                        AND ed.issued_at IS NOT NULL
                        THEN (ed.issued_at + make_interval(months => r.validity_months))::date
                      ELSE NULL
                    END
                  ) AS computed_expiry
             FROM hr.employee_documents ed
            WHERE ed.employee_id = $2
              AND ed.requirement_id = r.id
              AND ed.deleted_at IS NULL
            ORDER BY ed.created_at DESC
            LIMIT 1
         ) d ON true
        WHERE r.job_profile_id = $1
          AND r.tenant_id = $3
          AND r.deleted_at IS NULL
        ORDER BY r.sort_order, r.name`,
      [profile.id, employee.id, tenantId],
    );
    requirements = requirementsResult.rows;
  }

  const contractsResult = await client.query<EmployeeContract>(
    `SELECT c.id, c.contract_number, c.contract_type::text AS contract_type,
            c.contract_type_code,
            ct.name AS contract_type_name,
            c.provider_name,
            c.start_date::text AS start_date, c.end_date::text AS end_date,
            c.base_salary_cop::float8 AS base_salary_cop,
            c.status::text AS status, c.document_path, c.created_at
       FROM hr.contracts c
       LEFT JOIN hr.contract_types ct
         ON ct.tenant_id = c.tenant_id AND ct.code = c.contract_type_code
      WHERE c.tenant_id = $1
        AND c.employee_id = $2
        AND c.deleted_at IS NULL
      ORDER BY c.start_date DESC, c.created_at DESC`,
    [tenantId, employeeId],
  );

  const lifecycleResult = await client.query<EmployeeLifecycleEvent>(
    `SELECT ev.id, ev.event_type, ev.event_date::text AS event_date,
            ev.contract_id, s.name AS site_name, a.name AS area_name,
            p.name AS position_name,
            ev.base_salary_cop::float8 AS base_salary_cop,
            ev.reason, ev.notes, ev.created_at
       FROM hr.employee_lifecycle_events ev
       LEFT JOIN core.sites s ON s.id = ev.site_id
       LEFT JOIN core.areas a ON a.id = ev.area_id
       LEFT JOIN core.positions p ON p.id = ev.position_id
      WHERE ev.tenant_id = $1
        AND ev.employee_id = $2
      ORDER BY ev.event_date DESC, ev.created_at DESC`,
    [tenantId, employeeId],
  );

  const sociodemographic = await getEmployeeSociodemographic(
    client,
    tenantId,
    employeeId,
  );
  const stabilityCases = await listStabilityCasesForEmployee(
    client,
    tenantId,
    employeeId,
  );
  const discAssessments = await client.query<EmployeeDiscAssessment>(
    `SELECT d.id, d.profile_code, d.profile_name, d.scores,
            d.score::float8, d.interpretation, d.strengths, d.risks,
            d.recommendation, d.interpreted_at::text,
            d.completed_at::text,
            coalesce(m.full_name, m.email) AS interpreted_by_name
       FROM hr.selection_disc_assessments d
       LEFT JOIN core.memberships m
         ON m.user_id = d.interpreted_by AND m.tenant_id = d.tenant_id
      WHERE d.tenant_id = $1 AND d.employee_id = $2
      ORDER BY d.completed_at DESC`,
    [tenantId, employeeId],
  );
  const inductionCertificates = await client.query<EmployeeInductionCertificate>(
    `SELECT cert.id, c.title AS course_title, c.kind,
            cert.certificate_number, cert.score::float8,
            cert.issued_at::text, cert.expires_at::text, cert.file_path
       FROM hr.induction_certificates cert
       JOIN sst.induction_courses c ON c.id = cert.course_id
      WHERE cert.tenant_id = $1 AND cert.employee_id = $2
      ORDER BY cert.issued_at DESC, cert.created_at DESC`,
    [tenantId, employeeId],
  );
  const readiness = await client.query<{ shift_readiness: EmployeeShiftReadiness }>(
    `SELECT app.employee_shift_readiness($1, $2) AS shift_readiness`,
    [tenantId, employeeId],
  );

  return {
    employee: {
      id: employee.id,
      first_name: employee.first_name,
      last_name: employee.last_name,
      email: employee.email,
      site_id: employee.site_id,
      site_name: employee.site_name,
      employment_status: employee.employment_status,
      job_profile_id: employee.job_profile_id,
      termination_date: employee.termination_date,
      termination_reason: employee.termination_reason,
      photo_path: employee.photo_path,
      photo_file_name: employee.photo_file_name,
    },
    profile,
    requirements,
    contracts: contractsResult.rows,
    lifecycle: lifecycleResult.rows,
    sociodemographic,
    stability_cases: stabilityCases,
    disc_assessments: discAssessments.rows,
    induction_certificates: inductionCertificates.rows,
    shift_readiness: readiness.rows[0]?.shift_readiness ?? {
      ready: false,
      blockers: [],
    },
  };
}

export async function getMyEmployeeProfile(
  pool: Pool,
  actor: EmployeeActor,
): Promise<EmployeeProfile> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId ?? '',
      );
      const employeeId = await resolveOwnEmployeeId(client, actor);
      const employee = await fetchEmployeeBasic(client, actor.tenantId, employeeId);
      const wide = await client.query<{ wide: boolean }>(
        `SELECT app.has_tenant_wide_access() AS wide`,
      );
      if (!wide.rows[0]?.wide) {
        const access = await client.query<{ allowed: boolean }>(
          `SELECT app.is_site_accessible($1) AS allowed`,
          [employee.site_id],
        );
        if (!access.rows[0]?.allowed) {
          throw new AppError('forbidden', 'No tiene acceso a la sede del colaborador', 403);
        }
      }
      return buildEmployeeProfile(client, actor.tenantId, employeeId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getMyPhoto(
  pool: Pool,
  actor: EmployeeActor,
): Promise<{
  photo_path: string | null;
  photo_file_name: string | null;
  photo_url: string | null;
}> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId ?? '',
      );
      const employeeId = await resolveOwnEmployeeId(client, actor);
      const result = await client.query<{
        photo_path: string | null;
        photo_file_name: string | null;
      }>(
        `SELECT photo_path, photo_file_name
           FROM hr.employees
          WHERE id = $1
            AND tenant_id = $2
            AND deleted_at IS NULL`,
        [employeeId, actor.tenantId],
      );
      const row = result.rows[0];
      if (!row) {
        throw new AppError('not_found', 'Colaborador no encontrado', 404);
      }
      return {
        ...row,
        photo_url: row.photo_path
          ? await createSignedUrlForPath(
              'employee-documents',
              row.photo_path,
              3600,
            )
          : null,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateMyPhoto(
  pool: Pool,
  input: EmployeePhotoInput,
  actor: EmployeeActor,
): Promise<{ photo_path: string; photo_file_name: string }> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId ?? '',
      );
      const employeeId = await resolveOwnEmployeeId(client, actor);
      const expectedFragment = `/${employeeId}/photo/`;
      if (
        !input.storage_path.startsWith(`${actor.tenantId}/`) ||
        !input.storage_path.includes(expectedFragment) ||
        input.storage_path.includes('..')
      ) {
        throw new AppError(
          'bad_request',
          'La ruta de la foto no corresponde al colaborador',
          400,
        );
      }

      const updated = await client.query<{
        photo_path: string;
        photo_file_name: string;
      }>(
        `UPDATE hr.employees
            SET photo_path = $1,
                photo_file_name = $2,
                updated_by = $3,
                updated_at = now()
          WHERE id = $4
            AND tenant_id = $5
            AND deleted_at IS NULL
        RETURNING photo_path, photo_file_name`,
        [
          input.storage_path,
          input.file_name,
          actor.userId,
          employeeId,
          actor.tenantId,
        ],
      );

      const row = updated.rows[0];
      if (!row) {
        throw new AppError('not_found', 'Colaborador no encontrado', 404);
      }
      return row;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function getEmployeeProfileById(
  pool: Pool,
  employeeId: string,
  actor: EmployeeActor,
): Promise<EmployeeProfile> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId ?? '',
      );
      const employee = await fetchEmployeeBasic(client, actor.tenantId, employeeId);
      const wide = await client.query<{ wide: boolean }>(
        `SELECT app.has_tenant_wide_access() AS wide`,
      );
      if (!wide.rows[0]?.wide) {
        const access = await client.query<{ allowed: boolean }>(
          `SELECT app.is_site_accessible($1) AS allowed`,
          [employee.site_id],
        );
        if (!access.rows[0]?.allowed) {
          throw new AppError('forbidden', 'No tiene acceso a la sede del colaborador', 403);
        }
      }
      return buildEmployeeProfile(client, actor.tenantId, employeeId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function registerMyDocument(
  pool: Pool,
  input: RegisterEmployeeDocumentInput,
  actor: EmployeeActor,
): Promise<{ id: string; requirement_id: string; storage_path: string }> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId ?? '',
      );
      const employeeId = await resolveOwnEmployeeId(client, actor);
      return insertRequirementDocument(client, employeeId, input, actor);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function registerEmployeeDocument(
  pool: Pool,
  employeeId: string,
  input: RegisterEmployeeDocumentInput,
  actor: EmployeeActor,
): Promise<{ id: string; requirement_id: string; storage_path: string }> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId ?? '',
      );
      return insertRequirementDocument(client, employeeId, input, actor);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function insertRequirementDocument(
  client: PoolClient,
  employeeId: string,
  input: RegisterEmployeeDocumentInput,
  actor: EmployeeActor,
): Promise<{ id: string; requirement_id: string; storage_path: string }> {
  const employee = await fetchEmployeeBasic(
    client,
    actor.tenantId,
    employeeId,
  );

  if (!employee.job_profile_id) {
    throw new AppError(
      'bad_request',
      'El colaborador no tiene un perfil de cargo asignado',
      400,
    );
  }

  const requirement = await client.query<{
    id: string;
    name: string;
    validity_months: number | null;
  }>(
    `SELECT id, name, validity_months
       FROM hr.job_profile_requirements
      WHERE id = $1
        AND tenant_id = $2
        AND job_profile_id = $3
        AND deleted_at IS NULL`,
    [input.requirement_id, actor.tenantId, employee.job_profile_id],
  );
  if (requirement.rowCount === 0) {
    throw new AppError(
      'bad_request',
      'El requisito no pertenece al perfil de cargo del colaborador',
      400,
    );
  }
  const requirementRow = requirement.rows[0]!;
  if (requirementRow.validity_months !== null && !input.issued_at) {
    throw new AppError(
      'bad_request',
      `Indica la fecha del documento para calcular la vigencia de "${requirementRow.name}"`,
      400,
    );
  }

  const expectedPrefix = `${actor.tenantId}/${employee.site_id}/${employee.id}/requirements/`;
  if (!input.storage_path.startsWith(expectedPrefix)) {
    throw new AppError(
      'bad_request',
      'La ruta del documento no corresponde al colaborador',
      400,
    );
  }

  const inserted = await client.query<{
    id: string;
    requirement_id: string;
    storage_path: string;
  }>(
    `INSERT INTO hr.employee_documents
       (tenant_id, employee_id, document_type, file_name, storage_path,
        mime_type, size_bytes, uploaded_by, requirement_id, issued_at,
        expires_at)
     VALUES ($1, $2, 'profile_requirement', $3, $4, $5, $6, $7, $8,
             $9::date,
             CASE
               WHEN $9::date IS NOT NULL AND $10::int IS NOT NULL
                 THEN ($9::date + make_interval(months => $10::int))::date
               ELSE NULL
             END)
     RETURNING id, requirement_id, storage_path`,
    [
      actor.tenantId,
      employeeId,
      input.file_name,
      input.storage_path,
      input.mime_type,
      input.size_bytes,
      actor.userId,
      input.requirement_id,
      input.issued_at ?? null,
      requirementRow.validity_months,
    ],
  );

  return inserted.rows[0]!;
}

export async function terminateEmployee(
  pool: Pool,
  employeeId: string,
  input: TerminateEmployeeInput,
  actor: EmployeeActor,
): Promise<EmployeeSummary> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId ?? '',
      );

      const current = await client.query<{
        id: string;
        user_id: string | null;
        employment_status: EmploymentStatus;
        hire_date: string | null;
      }>(
        `SELECT id, user_id, employment_status::text AS employment_status,
                hire_date::text AS hire_date
           FROM hr.employees
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
          FOR UPDATE`,
        [employeeId, actor.tenantId],
      );
      const employee = current.rows[0];
      if (!employee) {
        throw new AppError('not_found', 'Colaborador no encontrado', 404);
      }
      if (employee.employment_status === 'terminated') {
        throw new AppError(
          'conflict',
          'El colaborador ya está desvinculado',
          409,
        );
      }
      if (employee.hire_date && input.termination_date < employee.hire_date) {
        throw new AppError(
          'bad_request',
          'La fecha de egreso no puede ser anterior a la fecha de ingreso',
          400,
        );
      }
      const today = await client.query<{ today: string }>(
        "SELECT (now() AT TIME ZONE 'America/Bogota')::date::text AS today",
      );
      if (input.termination_date > today.rows[0]!.today) {
        throw new AppError(
          'bad_request',
          'La fecha de egreso no puede ser futura. Registra el egreso cuando sea efectivo.',
          400,
        );
      }

      await client.query(
        `UPDATE hr.employees
            SET employment_status = 'terminated',
                termination_date = $2::date,
                termination_reason = $3,
                updated_by = $4,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $5`,
        [
          employeeId,
          input.termination_date,
          input.termination_reason,
          actor.userId,
          actor.tenantId,
        ],
      );

      const contracts = await client.query<{ id: string }>(
        `UPDATE hr.contracts
            SET status = 'terminated',
                end_date = CASE
                  WHEN end_date IS NULL OR end_date > $3::date THEN $3::date
                  ELSE end_date
                END,
                updated_by = $4,
                updated_at = now()
          WHERE tenant_id = $1
            AND employee_id = $2
            AND status = 'active'
            AND deleted_at IS NULL
          RETURNING id`,
        [
          actor.tenantId,
          employeeId,
          input.termination_date,
          actor.userId,
        ],
      );

      const contractIds = contracts.rows.map((row) => row.id);
      if (contractIds.length > 0) {
        await client.query(
          `UPDATE hr.document_compliance
              SET deleted_at = now(), updated_at = now()
            WHERE tenant_id = $1
              AND employee_id = $2
              AND contract_id = ANY($3::uuid[])
              AND deleted_at IS NULL`,
          [actor.tenantId, employeeId, contractIds],
        );
      }

      await client.query<{ reactivated: boolean }>(
        'SELECT app.set_employee_membership_status($1,$2,$3) AS reactivated',
        [actor.tenantId, employeeId, 'suspended'],
      );

      await client.query(
        `INSERT INTO hr.employee_lifecycle_events
           (tenant_id, employee_id, event_type, event_date, site_id, area_id,
            position_id, job_profile_id, reason, notes, created_by)
         SELECT tenant_id, id, 'termination', $3::date, site_id, area_id,
                position_id, job_profile_id, $4, $5, $6
           FROM hr.employees
          WHERE id = $1 AND tenant_id = $2`,
        [
          employeeId,
          actor.tenantId,
          input.termination_date,
          input.termination_reason,
          input.notes ?? null,
          actor.userId,
        ],
      );

      const terminationReason = input.termination_reason ?? '';
      const closureReason = /renuncia/i.test(terminationReason)
        ? 'Renuncia'
        : /cambio|traslado|área|area/i.test(terminationReason)
          ? 'Cambio de área'
          : 'Terminación de contrato';
      await client.query(
        'SELECT app.close_high_risk_exposure($1,$2,$3::date,$4,$5,$6)',
        [
          actor.tenantId,
          employeeId,
          input.termination_date,
          closureReason,
          input.notes?.trim() || terminationReason,
          actor.userId,
        ],
      );

      await client.query('SELECT app.refresh_compliance_statuses($1)', [
        actor.tenantId,
      ]);

      return fetchEmployee(client, actor.tenantId, employeeId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function rehireEmployee(
  pool: Pool,
  employeeId: string,
  input: RehireEmployeeInput,
  actor: EmployeeActor,
): Promise<{
  employee_id: string;
  contract_id: string;
  user_id: string | null;
  membership_reactivated: boolean;
}> {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId ?? '',
      );

      const current = await client.query<{
        id: string;
        user_id: string | null;
        email: string | null;
        employment_status: EmploymentStatus;
        termination_date: string | null;
      }>(
        `SELECT id, user_id, email::text AS email,
                employment_status::text AS employment_status,
                termination_date::text AS termination_date
           FROM hr.employees
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
          FOR UPDATE`,
        [employeeId, actor.tenantId],
      );
      const employee = current.rows[0];
      if (!employee) {
        throw new AppError('not_found', 'Colaborador no encontrado', 404);
      }
      if (employee.employment_status !== 'terminated') {
        throw new AppError(
          'conflict',
          'El colaborador no está desvinculado; no requiere reingreso',
          409,
        );
      }
      if (
        employee.termination_date &&
        input.start_date < employee.termination_date
      ) {
        throw new AppError(
          'bad_request',
          'La fecha de reingreso no puede ser anterior a la fecha de egreso',
          400,
        );
      }
      const today = await client.query<{ today: string }>(
        "SELECT (now() AT TIME ZONE 'America/Bogota')::date::text AS today",
      );
      if (input.start_date > today.rows[0]!.today) {
        throw new AppError(
          'bad_request',
          'La fecha de reingreso no puede ser futura. Regístralo cuando sea efectivo.',
          400,
        );
      }

      const activeContract = await client.query<{ id: string }>(
        `SELECT id FROM hr.contracts
          WHERE tenant_id = $1 AND employee_id = $2
            AND status = 'active' AND deleted_at IS NULL`,
        [actor.tenantId, employeeId],
      );
      if (activeContract.rowCount && activeContract.rowCount > 0) {
        throw new AppError(
          'conflict',
          'El colaborador ya tiene un contrato activo',
          409,
        );
      }

      const jobProfileId = await resolveRehireProfile(client, actor.tenantId, {
        siteId: input.site_id,
        areaId: input.area_id,
        positionId: input.position_id,
        jobProfileId: input.job_profile_id,
      });

      if (input.coordinator_employee_id) {
        await assertCoordinatorExists(
          client,
          actor.tenantId,
          input.coordinator_employee_id,
          employeeId,
        );
      }

      const contractNumber =
        input.contract_number?.trim() ||
        `CT-RE-${Date.now().toString(36)}-${randomUUID().slice(0, 4)}`;

      assertTenantStoragePath(actor.tenantId, input.contract_file_path);

      const contract = await client.query<{ id: string }>(
        `INSERT INTO hr.contracts
           (tenant_id, employee_id, site_id, contract_number, contract_type,
            start_date, end_date, base_salary_cop, salary_period, work_mode,
            status, signed_at, document_path, created_by, updated_by)
         VALUES ($1,$2,$3,$4,$5::app.contract_type,$6,$7,$8,'monthly','onsite',
                 'active',now(),$9,$10,$10)
         RETURNING id`,
        [
          actor.tenantId,
          employeeId,
          input.site_id,
          contractNumber,
          input.contract_type,
          input.start_date,
          input.end_date ?? null,
          input.salary ?? null,
          input.contract_file_path,
          actor.userId,
        ],
      );
      const contractId = contract.rows[0]!.id;

      await client.query(
        `UPDATE hr.document_compliance
            SET deleted_at = now(), updated_at = now()
          WHERE tenant_id = $1
            AND employee_id = $2
            AND document_type = 'contract'
            AND contract_id IS DISTINCT FROM $3
            AND deleted_at IS NULL`,
        [actor.tenantId, employeeId, contractId],
      );

      await client.query(
        `INSERT INTO hr.document_compliance
           (tenant_id, employee_id, contract_id, document_type, title, file_path,
            issued_at, expires_at, last_uploaded_at, created_by)
         VALUES ($1,$2,$3,'contract','Contrato de reingreso',$4,
                 $5::date,$6::date,now(),$7)`,
        [
          actor.tenantId,
          employeeId,
          contractId,
          input.contract_file_path,
          input.start_date,
          input.end_date ?? null,
          actor.userId,
        ],
      );

      await client.query(
        `UPDATE hr.employees
            SET site_id = $2,
                area_id = $3,
                position_id = $4,
                job_profile_id = $5,
                coordinator_employee_id = COALESCE($6, coordinator_employee_id),
                employment_status = 'active',
                hire_date = $7::date,
                termination_date = NULL,
                termination_reason = NULL,
                updated_by = $8,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $9`,
        [
          employeeId,
          input.site_id,
          input.area_id ?? null,
          input.position_id,
          jobProfileId,
          input.coordinator_employee_id ?? null,
          input.start_date,
          actor.userId,
          actor.tenantId,
        ],
      );

      const membership = await client.query<{ reactivated: boolean }>(
        'SELECT app.set_employee_membership_status($1,$2,$3) AS reactivated',
        [actor.tenantId, employeeId, 'active'],
      );
      const membershipReactivated = Boolean(membership.rows[0]?.reactivated);

      await client.query(
        `INSERT INTO hr.employee_lifecycle_events
           (tenant_id, employee_id, event_type, event_date, contract_id,
            site_id, area_id, position_id, job_profile_id, base_salary_cop,
            reason, notes, created_by)
         VALUES ($1,$2,'rehire',$3::date,$4,$5,$6,$7,$8,$9,
                 'Reingreso',$10,$11)`,
        [
          actor.tenantId,
          employeeId,
          input.start_date,
          contractId,
          input.site_id,
          input.area_id ?? null,
          input.position_id,
          jobProfileId,
          input.salary ?? null,
          input.notes ?? null,
          actor.userId,
        ],
      );

      await client.query('SELECT app.refresh_compliance_statuses($1)', [
        actor.tenantId,
      ]);

      return {
        employee_id: employeeId,
        contract_id: contractId,
        user_id: employee.user_id,
        membership_reactivated: membershipReactivated,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export interface EmployeeAccountResult {
  employee_id: string;
  email: string;
  user_id: string;
  membership_id: string;
}

export interface EmployeePasswordReset {
  employee_id: string;
  email: string;
}

/**
 * Crea la cuenta del colaborador con la contraseña que define el administrador
 * y provisiona su membresía con el rol employee.
 */
export async function createEmployeeAccount(
  pool: Pool,
  employeeId: string,
  actor: EmployeeActor,
  input: { password: string },
): Promise<EmployeeAccountResult> {
  const employee = await withTransaction(pool, async (client) => {
    await setTenantContext(
      client,
      actor.tenantId,
      actor.userId,
      actor.requestId ?? '',
    );

    const basic = await fetchEmployeeBasic(client, actor.tenantId, employeeId);
    if (!basic.email) {
      throw new AppError(
        'bad_request',
        'Registra el correo del colaborador antes de crear su cuenta',
        400,
      );
    }
    if (basic.employment_status === 'terminated') {
      throw new AppError(
        'bad_request',
        'No se puede crear una cuenta para un colaborador desvinculado',
        400,
      );
    }
    if (basic.user_id) {
      throw new AppError(
        'conflict',
        'El colaborador ya tiene un usuario vinculado',
        409,
      );
    }

    const canCreate = await client.query<{ allowed: boolean }>(
      'SELECT app.has_permission($1) AS allowed',
      ['membership.create'],
    );
    if (!canCreate.rows[0]?.allowed) {
      throw new AppError(
        'forbidden',
        'No tienes permiso para crear cuentas de colaboradores',
        403,
      );
    }

    const membership = await client.query<{ id: string }>(
      `SELECT id
         FROM core.memberships
        WHERE tenant_id = $1
          AND email = $2
          AND deleted_at IS NULL`,
      [actor.tenantId, basic.email],
    );
    if (membership.rowCount && membership.rowCount > 0) {
      throw new AppError(
        'conflict',
        'Ese correo ya pertenece a un miembro de la empresa',
        409,
      );
    }

    return basic;
  });

  const auth = await upsertAuthUser({
    email: employee.email!,
    password: input.password,
    fullName: employeeName(employee),
  });

  try {
    const membershipId = await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId ?? '',
      );

      const result = await client.query<{ membership_id: string }>(
        'SELECT app.provision_employee_membership($1, $2, $3) AS membership_id',
        [actor.tenantId, auth.userId, employeeId],
      );
      return result.rows[0]!.membership_id;
    });

    return {
      employee_id: employeeId,
      email: employee.email!,
      user_id: auth.userId,
      membership_id: membershipId,
    };
  } catch (error) {
    // El usuario de Auth no debe quedar huérfano si falla el provisionamiento.
    if (auth.created) await deleteAuthUser(auth.userId);
    throw mapPostgresError(error);
  }
}

/**
 * Restablece la contraseña de un colaborador ya vinculado con la contraseña
 * que define el administrador.
 */
export async function resetEmployeePassword(
  pool: Pool,
  employeeId: string,
  actor: EmployeeActor,
  input: { password: string },
): Promise<EmployeePasswordReset> {
  const employee = await withTransaction(pool, async (client) => {
    await setTenantContext(
      client,
      actor.tenantId,
      actor.userId,
      actor.requestId ?? '',
    );

    const basic = await fetchEmployeeBasic(client, actor.tenantId, employeeId);
    if (!basic.email) {
      throw new AppError(
        'bad_request',
        'Registra el correo del colaborador antes de restablecer su contraseña',
        400,
      );
    }
    if (basic.employment_status === 'terminated') {
      throw new AppError(
        'bad_request',
        'No se puede restablecer la contraseña de un colaborador desvinculado',
        400,
      );
    }
    if (!basic.user_id) {
      throw new AppError(
        'bad_request',
        'El colaborador no tiene una cuenta vinculada. Créala primero.',
        400,
      );
    }
    return basic;
  });

  const writeAllowed = await withTransaction(pool, async (client) => {
    await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId ?? '');
    const r = await client.query<{ allowed: boolean }>(
      'SELECT app.tenant_write_allowed($1) AS allowed',
      [actor.tenantId],
    );
    return Boolean(r.rows[0]?.allowed);
  });
  if (!writeAllowed) {
    throw new AppError('forbidden', 'La empresa está en modo de solo lectura', 423);
  }

  await setAuthUserPassword(employee.user_id!, input.password);

  return {
    employee_id: employeeId,
    email: employee.email!,
  };
}
