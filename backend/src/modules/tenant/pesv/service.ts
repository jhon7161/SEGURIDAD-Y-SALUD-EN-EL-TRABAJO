import type { Pool, PoolClient, QueryResultRow } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { colombiaYear } from '../../../lib/dates.js';
import type {
  CreateDriverInput,
  CreateIncidentInput,
  CreateInspectionInput,
  CreateMaintenanceInput,
  CreatePlanActivityInput,
  CreateRouteAssignmentInput,
  CreateRouteInput,
  CreateTrainingInput,
  CreateTripInput,
  CreateVehicleDocumentInput,
  CreateVehicleInput,
  PesvPlanInput,
  UpdateDriverInput,
  UpdateIncidentInput,
  UpdateInspectionInput,
  UpdateMaintenanceInput,
  UpdatePlanActivityInput,
  UpdateRouteInput,
  UpdateTrainingInput,
  UpdateTripInput,
  UpdateVehicleDocumentInput,
  UpdateVehicleInput,
} from './schemas.js';

export interface PesvActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

async function ctx(client: PoolClient, actor: PesvActor): Promise<void> {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

function todayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function dateOnly(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value);
  return text.length >= 10 ? text.slice(0, 10) : text;
}

type ExpiryStatus = 'missing' | 'expired' | 'warning' | 'valid';

function expiryInfo(value: unknown, warningDays = 30): {
  status: ExpiryStatus;
  days_remaining: number | null;
} {
  const date = dateOnly(value);
  if (!date) return { status: 'missing', days_remaining: null };
  const [year, month, day] = date.split('-').map(Number);
  const target = Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  const today = todayUtc().getTime();
  const days = Math.round((target - today) / 86_400_000);
  if (days < 0) return { status: 'expired', days_remaining: days };
  if (days <= warningDays) return { status: 'warning', days_remaining: days };
  return { status: 'valid', days_remaining: days };
}

function normalizeDates<T extends Record<string, unknown>>(row: T): T {
  const result: Record<string, unknown> = { ...row };
  for (const key of Object.keys(result)) {
    if (!/(_date|_at|_until|_from)$/.test(key)) continue;
    const value = result[key];
    if (value instanceof Date) {
      const pad = (n: number) => String(n).padStart(2, '0');
      result[key] = `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
    } else if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
      result[key] = value.slice(0, 10);
    }
  }
  return result as T;
}

async function insertEntity<T extends QueryResultRow = QueryResultRow>(
  pool: Pool,
  actor: PesvActor,
  table: string,
  data: Record<string, unknown>,
  columns: string[],
  options: {
    validate?: (client: PoolClient) => Promise<void>;
    createdBy?: string | null;
    updatedBy?: string | null;
  } = {},
): Promise<T> {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (options.validate) await options.validate(client);
      const cols: string[] = ['tenant_id'];
      const values: unknown[] = [actor.tenantId];
      const placeholders: string[] = ['$1'];
      for (const col of columns) {
        if (data[col] === undefined) continue;
        cols.push(col);
        values.push(data[col]);
        placeholders.push(`$${values.length}`);
      }
      if (options.createdBy) {
        cols.push(options.createdBy);
        values.push(actor.userId);
        placeholders.push(`$${values.length}`);
      }
      if (options.updatedBy) {
        cols.push(options.updatedBy);
        values.push(actor.userId);
        placeholders.push(`$${values.length}`);
      }
      const result = await client.query<T>(
        `INSERT INTO ${table} (${cols.join(', ')})
         VALUES (${placeholders.join(', ')})
         RETURNING *`,
        values,
      );
      return result.rows[0]!;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function updateEntity<T extends QueryResultRow = QueryResultRow>(
  pool: Pool,
  actor: PesvActor,
  table: string,
  id: string,
  data: Record<string, unknown>,
  columns: string[],
  options: {
    validate?: (client: PoolClient) => Promise<void>;
    updatedBy?: string | null;
  } = {},
): Promise<T> {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      if (options.validate) await options.validate(client);
      const sets: string[] = [];
      const values: unknown[] = [];
      for (const col of columns) {
        if (data[col] === undefined) continue;
        values.push(data[col]);
        sets.push(`${col} = $${values.length}`);
      }
      if (sets.length === 0) {
        throw new AppError('bad_request', 'Envía al menos un campo para actualizar', 400);
      }
      if (options.updatedBy) {
        values.push(actor.userId);
        sets.push(`${options.updatedBy} = $${values.length}`);
      }
      sets.push('updated_at = now()');
      values.push(id, actor.tenantId);
      const result = await client.query<T>(
        `UPDATE ${table}
            SET ${sets.join(', ')}
          WHERE id = $${values.length - 1} AND tenant_id = $${values.length}
          RETURNING *`,
        values,
      );
      if (!result.rows[0]) {
        throw new AppError('not_found', 'Registro PESV no encontrado', 404);
      }
      return result.rows[0]!;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function deleteEntity(
  pool: Pool,
  actor: PesvActor,
  table: string,
  id: string,
  entityLabel: string,
): Promise<{ ok: true }> {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query(
        `DELETE FROM ${table} WHERE id = $1 AND tenant_id = $2`,
        [id, actor.tenantId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', `${entityLabel} no encontrado`, 404);
      }
      return { ok: true } as const;
    });
  } catch (error) {
    const pgError = error as { code?: string };
    if (pgError.code === '23503') {
      throw new AppError(
        'conflict',
        `${entityLabel} tiene registros relacionados y no se puede eliminar. Puedes cambiar su estado a inactivo.`,
        409,
      );
    }
    throw mapPostgresError(error);
  }
}

async function listRows<T extends QueryResultRow>(
  pool: Pool,
  actor: PesvActor,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<T>(sql, params);
      return result.rows;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function assertRef(
  client: PoolClient,
  table: string,
  id: string | null | undefined,
  tenantId: string,
  label: string,
): Promise<void> {
  if (!id) return;
  const result = await client.query(
    `SELECT 1 FROM ${table} WHERE id = $1 AND tenant_id = $2`,
    [id, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', `${label} no pertenece a la empresa.`, 400);
  }
}

async function validateParentRefs(
  client: PoolClient,
  actor: PesvActor,
  data: Record<string, unknown>,
): Promise<void> {
  if (data.site_id !== undefined) {
    await assertRef(client, 'core.sites', data.site_id as string | null, actor.tenantId, 'La sede');
  }
  if (data.vehicle_id !== undefined) {
    await assertRef(client, 'pesv.vehicles', data.vehicle_id as string | null, actor.tenantId, 'El vehículo');
  }
  if (data.driver_id !== undefined) {
    await assertRef(client, 'pesv.drivers', data.driver_id as string | null, actor.tenantId, 'El conductor');
  }
  if (data.route_id !== undefined) {
    await assertRef(client, 'pesv.routes', data.route_id as string | null, actor.tenantId, 'La ruta');
  }
  if (data.default_driver_id !== undefined) {
    await assertRef(client, 'pesv.drivers', data.default_driver_id as string | null, actor.tenantId, 'El conductor');
  }
  if (data.employee_id !== undefined) {
    await assertRef(client, 'hr.employees', data.employee_id as string | null, actor.tenantId, 'El colaborador');
  }
  if (data.responsible_employee_id !== undefined) {
    await assertRef(client, 'hr.employees', data.responsible_employee_id as string | null, actor.tenantId, 'El colaborador responsable');
  }
  if (data.responsible_user_id !== undefined && data.responsible_user_id) {
    const member = await client.query(
      `SELECT 1 FROM core.memberships
        WHERE tenant_id = $1 AND user_id = $2 AND status = 'active' AND deleted_at IS NULL LIMIT 1`,
      [actor.tenantId, data.responsible_user_id],
    );
    if (member.rowCount === 0) {
      throw new AppError('bad_request', 'El usuario responsable no pertenece a la empresa.', 400);
    }
  }
  if (data.atel_record_id !== undefined) {
    await assertRef(client, 'sst.management_records', data.atel_record_id as string | null, actor.tenantId, 'El registro AT/EL');
  }
  if (Array.isArray(data.driver_ids)) {
    for (const driverId of data.driver_ids) {
      await assertRef(client, 'pesv.drivers', driverId as string, actor.tenantId, 'El conductor');
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Plan PESV                                                                  */
/* -------------------------------------------------------------------------- */

const ACTIVITY_COLUMNS = [
  'component', 'title', 'description', 'responsible_user_id',
  'responsible_employee_id', 'responsible_name', 'due_date', 'budget_cop',
  'status', 'progress', 'evidence_path', 'evidence_name', 'notes',
];

export async function getPesvPlan(pool: Pool, actor: PesvActor, year: number) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const planResult = await client.query(
        `SELECT * FROM pesv.plans WHERE tenant_id = $1 AND year = $2`,
        [actor.tenantId, year],
      );
      const plan = planResult.rows[0] ?? null;
      if (!plan) {
        return { year, plan: null, activities: [], progress: { total: 0, done: 0, in_progress: 0, pending: 0, pct: 0 } };
      }
      const activitiesResult = await client.query(
        `SELECT * FROM pesv.plan_activities
          WHERE tenant_id = $1 AND plan_id = $2
          ORDER BY due_date NULLS LAST, created_at ASC`,
        [actor.tenantId, plan.id],
      );
      const activities = activitiesResult.rows.map(normalizeDates);
      const active = activities.filter((a) => a.status !== 'cancelled');
      const done = active.filter((a) => a.status === 'done').length;
      const inProgress = active.filter((a) => a.status === 'in_progress').length;
      const pending = active.filter((a) => a.status === 'pending').length;
      return {
        year,
        plan: normalizeDates(plan),
        activities,
        progress: {
          total: active.length,
          done,
          in_progress: inProgress,
          pending,
          pct: active.length > 0 ? Math.round((done * 100) / active.length) : 0,
        },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function savePesvPlan(pool: Pool, actor: PesvActor, input: PesvPlanInput) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await validateParentRefs(client, actor, input as Record<string, unknown>);
      const existing = await client.query(
        `SELECT * FROM pesv.plans WHERE tenant_id = $1 AND year = $2`,
        [actor.tenantId, input.year],
      );
      const current = existing.rows[0] ?? null;
      const value = (key: string, fallback: unknown = null) =>
        input[key as keyof PesvPlanInput] !== undefined
          ? input[key as keyof PesvPlanInput]
          : current
            ? current[key]
            : fallback;
      const savedResult = await client.query(
        `INSERT INTO pesv.plans (
           tenant_id, year, title, status, scope, policy, objectives, methodology,
           responsible_user_id, responsible_employee_id, responsible_name,
           leader_name, budget_cop, start_date, end_date, approved_at,
           approval_act_number, evidence_path, evidence_name, notes,
           created_by, updated_by
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14,
           $15, $16, $17, $18, $19, $20, $21, $21
         )
         ON CONFLICT (tenant_id, year) DO UPDATE SET
           title = EXCLUDED.title,
           status = EXCLUDED.status,
           scope = EXCLUDED.scope,
           policy = EXCLUDED.policy,
           objectives = EXCLUDED.objectives,
           methodology = EXCLUDED.methodology,
           responsible_user_id = EXCLUDED.responsible_user_id,
           responsible_employee_id = EXCLUDED.responsible_employee_id,
           responsible_name = EXCLUDED.responsible_name,
           leader_name = EXCLUDED.leader_name,
           budget_cop = EXCLUDED.budget_cop,
           start_date = EXCLUDED.start_date,
           end_date = EXCLUDED.end_date,
           approved_at = EXCLUDED.approved_at,
           approval_act_number = EXCLUDED.approval_act_number,
           evidence_path = EXCLUDED.evidence_path,
           evidence_name = EXCLUDED.evidence_name,
           notes = EXCLUDED.notes,
           updated_by = $21,
           updated_at = now()
         RETURNING *`,
        [
          actor.tenantId,
          input.year,
          value('title', 'Plan Estratégico de Seguridad Vial'),
          value('status', 'draft'),
          value('scope'),
          value('policy'),
          value('objectives'),
          value('methodology', 'Resolución 40595 de 2022'),
          value('responsible_user_id'),
          value('responsible_employee_id'),
          value('responsible_name'),
          value('leader_name'),
          value('budget_cop', 0),
          value('start_date'),
          value('end_date'),
          value('approved_at'),
          value('approval_act_number'),
          value('evidence_path'),
          value('evidence_name'),
          value('notes'),
          actor.userId,
        ],
      );
      const saved = normalizeDates(savedResult.rows[0]! as Record<string, unknown>);
      await syncLegacyPesvRecord(client, actor, saved);
      return saved;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

/**
 * Mantiene el registro condicional PESV de gestión SST como espejo del plan
 * nuevo, para que los estándares 2.4.1, 2.7.1 y 6.1.1 sigan alimentándose.
 */
async function syncLegacyPesvRecord(
  client: PoolClient,
  actor: PesvActor,
  plan: Record<string, unknown>,
): Promise<void> {
  const year = Number(plan.year);
  const status = String(plan.status ?? 'draft');
  const implemented = ['approved', 'in_progress', 'closed'].includes(status);
  const existing = await client.query<{ id: string; metadata: Record<string, unknown> }>(
    `SELECT id, metadata
       FROM sst.management_records
      WHERE tenant_id = $1
        AND record_type = 'otro'
        AND deleted_at IS NULL
        AND metadata->>'conditional_requirement' = 'pesv'
        AND COALESCE(metadata->>'year', '') = $2
      ORDER BY updated_at DESC
      LIMIT 1`,
    [actor.tenantId, String(year)],
  );
  const current = existing.rows[0] ?? null;
  const metadata: Record<string, unknown> = {
    ...(current?.metadata ?? {}),
    conditional_requirement: 'pesv',
    year,
    pesv_source: 'pesv_module',
    pesv_plan_id: plan.id,
    pesv_status: status,
    conditional_data: {
      required: 'Sí',
      implemented,
      plan_name: String(plan.title ?? `PESV ${year}`),
      responsible: String(plan.responsible_name ?? ''),
      date: String(plan.approved_at ?? plan.start_date ?? ''),
      actions: String(plan.objectives ?? plan.scope ?? ''),
      indicators: String(plan.policy ?? ''),
      notes: String(plan.notes ?? ''),
    },
    updated_at: new Date().toISOString(),
  };
  const statusValue =
    status === 'cancelled' ? 'cancelled' : implemented ? 'completed' : 'in_progress';
  const progress = implemented ? 100 : 35;
  const title = `Plan Estratégico de Seguridad Vial (PESV) · ${year}`.slice(0, 240);
  const description =
    (plan.scope ? String(plan.scope) : null) ??
    (plan.policy ? String(plan.policy) : null) ??
    'Plan Estratégico de Seguridad Vial gestionado desde el módulo PESV.';
  if (current) {
    await client.query(
      `UPDATE sst.management_records
          SET standard_codes = ARRAY['2.4.1','2.7.1','6.1.1']::text[],
              title = $3,
              description = $4,
              responsible_user_id = $5,
              responsible_employee_id = $6,
              start_date = $7::date,
              status = $8,
              progress = $9,
              evidence_path = $10,
              evidence_name = $11,
              signed_date = $12::date,
              metadata = $13::jsonb,
              updated_at = now()
        WHERE id = $1 AND tenant_id = $2`,
      [
        current.id,
        actor.tenantId,
        title,
        description,
        plan.responsible_user_id ?? null,
        plan.responsible_employee_id ?? null,
        plan.start_date ?? null,
        statusValue,
        progress,
        plan.evidence_path ?? null,
        plan.evidence_name ?? null,
        plan.approved_at ?? null,
        JSON.stringify(metadata),
      ],
    );
  } else {
    await client.query(
      `INSERT INTO sst.management_records (
         tenant_id, record_type, standard_codes, title, description,
         responsible_user_id, responsible_employee_id, start_date,
         status, progress, evidence_path, evidence_name, signed_date,
         created_by, metadata
       ) VALUES (
         $1, 'otro', ARRAY['2.4.1','2.7.1','6.1.1']::text[], $2, $3,
         $4, $5, $6::date, $7, $8, $9, $10, $11::date, $12, $13::jsonb
       )`,
      [
        actor.tenantId,
        title,
        description,
        plan.responsible_user_id ?? null,
        plan.responsible_employee_id ?? null,
        plan.start_date ?? null,
        statusValue,
        progress,
        plan.evidence_path ?? null,
        plan.evidence_name ?? null,
        plan.approved_at ?? null,
        actor.userId,
        JSON.stringify(metadata),
      ],
    );
  }
}

export async function createPlanActivity(
  pool: Pool,
  actor: PesvActor,
  input: CreatePlanActivityInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await validateParentRefs(client, actor, input as Record<string, unknown>);
      let planId = input.plan_id ?? null;
      if (!planId) {
        const year = input.year ?? colombiaYear();
        const planResult = await client.query<{ id: string }>(
          `SELECT id FROM pesv.plans WHERE tenant_id = $1 AND year = $2`,
          [actor.tenantId, year],
        );
        if (planResult.rows[0]) {
          planId = planResult.rows[0].id;
        } else {
          const insertedPlan = await client.query<{ id: string }>(
            `INSERT INTO pesv.plans (tenant_id, year, title, status, created_by, updated_by)
             VALUES ($1, $2, $3, 'draft', $4, $4)
             RETURNING id`,
            [actor.tenantId, year, `Plan Estratégico de Seguridad Vial ${year}`, actor.userId],
          );
          planId = insertedPlan.rows[0]!.id;
        }
      } else {
        await assertRef(client, 'pesv.plans', planId, actor.tenantId, 'El plan PESV');
      }
      const result = await client.query(
        `INSERT INTO pesv.plan_activities (
           tenant_id, plan_id, component, title, description,
           responsible_user_id, responsible_employee_id, responsible_name,
           due_date, budget_cop, status, progress, evidence_path, evidence_name,
           notes, created_by, updated_by
         ) VALUES (
           $1, $2, COALESCE($3, 'general'), $4, $5, $6, $7, $8, $9, $10,
           COALESCE($11, 'pending'), COALESCE($12, 0), $13, $14, $15, $16, $16
         )
         RETURNING *`,
        [
          actor.tenantId,
          planId,
          input.component,
          input.title,
          input.description ?? null,
          input.responsible_user_id ?? null,
          input.responsible_employee_id ?? null,
          input.responsible_name ?? null,
          input.due_date ?? null,
          input.budget_cop ?? 0,
          input.status,
          input.progress,
          input.evidence_path ?? null,
          input.evidence_name ?? null,
          input.notes ?? null,
          actor.userId,
        ],
      );
      return { ...normalizeDates(result.rows[0]!), plan_id: planId };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updatePlanActivity(
  pool: Pool,
  actor: PesvActor,
  id: string,
  input: UpdatePlanActivityInput,
) {
  const row = await updateEntity(
    pool,
    actor,
    'pesv.plan_activities',
    id,
    input as Record<string, unknown>,
    ACTIVITY_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      updatedBy: 'updated_by',
    },
  );
  return normalizeDates(row);
}

export async function deletePlanActivity(pool: Pool, actor: PesvActor, id: string) {
  return deleteEntity(pool, actor, 'pesv.plan_activities', id, 'Actividad PESV');
}

/* -------------------------------------------------------------------------- */
/* Conductores                                                                */
/* -------------------------------------------------------------------------- */

const DRIVER_COLUMNS = [
  'employee_id', 'full_name', 'document_type', 'document_number', 'phone', 'email',
  'driver_type', 'status', 'license_number', 'license_categories',
  'license_issue_date', 'license_expiry_date', 'license_issuer',
  'license_restrictions', 'license_file_path', 'license_file_name',
  'medical_exam_date', 'medical_exam_expiry_date', 'medical_concept',
  'medical_restrictions', 'arl_affiliation', 'emergency_contact_name',
  'emergency_contact_phone', 'notes',
];

type DriverView = Record<string, unknown> & {
  license_status: ExpiryStatus;
  license_days_remaining: number | null;
  medical_status: ExpiryStatus;
  medical_days_remaining: number | null;
  full_name: string;
  status: string;
  license_expiry_date: string | null;
  medical_exam_expiry_date: string | null;
};

function decorateDriver(row: Record<string, unknown>): DriverView {
  const license = expiryInfo(row.license_expiry_date, 30);
  const medical = expiryInfo(row.medical_exam_expiry_date, 30);
  return {
    ...(normalizeDates(row) as Record<string, unknown>),
    license_status: license.status,
    license_days_remaining: license.days_remaining,
    medical_status: medical.status,
    medical_days_remaining: medical.days_remaining,
  } as DriverView;
}

export async function listDrivers(pool: Pool, actor: PesvActor) {
  const rows = await listRows<Record<string, unknown>>(
    pool,
    actor,
    `SELECT d.*,
            (SELECT string_agg(DISTINCT v.plate, ', ')
               FROM pesv.vehicles v
              WHERE v.tenant_id = d.tenant_id AND v.default_driver_id = d.id) AS assigned_vehicles
       FROM pesv.drivers d
      WHERE d.tenant_id = $1
      ORDER BY (d.status = 'active') DESC, d.full_name`,
    [actor.tenantId],
  );
  return rows.map(decorateDriver);
}

export async function createDriver(pool: Pool, actor: PesvActor, input: CreateDriverInput) {
  const row = await insertEntity(
    pool,
    actor,
    'pesv.drivers',
    {
      ...input,
      full_name: input.full_name,
      document_type: input.document_type ?? 'CC',
      driver_type: input.driver_type ?? 'interno',
      status: input.status ?? 'active',
      license_categories: input.license_categories ?? [],
    },
    DRIVER_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      createdBy: 'created_by',
      updatedBy: 'updated_by',
    },
  );
  return decorateDriver(row as Record<string, unknown>);
}

export async function updateDriver(
  pool: Pool,
  actor: PesvActor,
  id: string,
  input: UpdateDriverInput,
) {
  const row = await updateEntity(
    pool,
    actor,
    'pesv.drivers',
    id,
    input as Record<string, unknown>,
    DRIVER_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      updatedBy: 'updated_by',
    },
  );
  return decorateDriver(row as Record<string, unknown>);
}

export async function deleteDriver(pool: Pool, actor: PesvActor, id: string) {
  return deleteEntity(pool, actor, 'pesv.drivers', id, 'Conductor');
}

/* -------------------------------------------------------------------------- */
/* Vehículos                                                                  */
/* -------------------------------------------------------------------------- */

const VEHICLE_COLUMNS = [
  'site_id', 'plate', 'internal_code', 'vehicle_type', 'brand', 'model',
  'model_year', 'color', 'vin', 'engine_number', 'ownership', 'status',
  'odometer_km', 'capacity', 'default_driver_id', 'gps_provider', 'notes',
];

export async function listVehicles(pool: Pool, actor: PesvActor) {
  const rows = await listRows<Record<string, unknown>>(
    pool,
    actor,
    `SELECT v.*,
            s.name AS site_name,
            d.full_name AS default_driver_name,
            (SELECT count(*)::int FROM pesv.vehicle_documents vd
              WHERE vd.vehicle_id = v.id AND vd.expiry_date < CURRENT_DATE) AS documents_expired,
            (SELECT count(*)::int FROM pesv.vehicle_documents vd
              WHERE vd.vehicle_id = v.id AND vd.expiry_date >= CURRENT_DATE
                AND vd.expiry_date <= CURRENT_DATE + 30) AS documents_warning,
            (SELECT vm.next_date::text FROM pesv.vehicle_maintenance vm
              WHERE vm.vehicle_id = v.id AND vm.next_date IS NOT NULL
              ORDER BY vm.performed_date DESC, vm.created_at DESC LIMIT 1) AS next_maintenance_date,
            (SELECT vm.next_odometer_km FROM pesv.vehicle_maintenance vm
              WHERE vm.vehicle_id = v.id AND vm.next_odometer_km IS NOT NULL
              ORDER BY vm.performed_date DESC, vm.created_at DESC LIMIT 1) AS next_maintenance_km
       FROM pesv.vehicles v
       LEFT JOIN core.sites s ON s.id = v.site_id
       LEFT JOIN pesv.drivers d ON d.id = v.default_driver_id
      WHERE v.tenant_id = $1
      ORDER BY (v.status = 'active') DESC, v.plate`,
    [actor.tenantId],
  );
  return rows.map((row) => {
    const maintenance = expiryInfo(row.next_maintenance_date, 30);
    return {
      ...normalizeDates(row),
      maintenance_status: maintenance.status,
      maintenance_days_remaining: maintenance.days_remaining,
    };
  });
}

export async function createVehicle(pool: Pool, actor: PesvActor, input: CreateVehicleInput) {
  const row = await insertEntity(
    pool,
    actor,
    'pesv.vehicles',
    {
      ...input,
      vehicle_type: input.vehicle_type ?? 'camioneta',
      ownership: input.ownership ?? 'propio',
      status: input.status ?? 'active',
      odometer_km: input.odometer_km ?? 0,
    },
    VEHICLE_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      createdBy: 'created_by',
      updatedBy: 'updated_by',
    },
  );
  return normalizeDates(row as Record<string, unknown>);
}

export async function updateVehicle(
  pool: Pool,
  actor: PesvActor,
  id: string,
  input: UpdateVehicleInput,
) {
  const row = await updateEntity(
    pool,
    actor,
    'pesv.vehicles',
    id,
    input as Record<string, unknown>,
    VEHICLE_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      updatedBy: 'updated_by',
    },
  );
  return normalizeDates(row as Record<string, unknown>);
}

export async function deleteVehicle(pool: Pool, actor: PesvActor, id: string) {
  return deleteEntity(pool, actor, 'pesv.vehicles', id, 'Vehículo');
}

/* -------------------------------------------------------------------------- */
/* Documentos vehiculares                                                     */
/* -------------------------------------------------------------------------- */

const VEHICLE_DOC_COLUMNS = [
  'vehicle_id', 'document_type', 'policy_number', 'issuer_name', 'coverage',
  'start_date', 'expiry_date', 'file_path', 'file_name', 'notes',
];

export async function listVehicleDocuments(pool: Pool, actor: PesvActor) {
  const rows = await listRows<Record<string, unknown>>(
    pool,
    actor,
    `SELECT vd.*, v.plate AS vehicle_plate, v.vehicle_type, v.brand, v.model
       FROM pesv.vehicle_documents vd
       JOIN pesv.vehicles v ON v.id = vd.vehicle_id
      WHERE vd.tenant_id = $1
      ORDER BY vd.expiry_date ASC, v.plate`,
    [actor.tenantId],
  );
  return rows.map((row) => decorateVehicleDocument(row));
}

function decorateVehicleDocument(row: Record<string, unknown>) {
  const info = expiryInfo(row.expiry_date, 30);
  return {
    ...normalizeDates(row),
    status: info.status,
    days_remaining: info.days_remaining,
  };
}

function decorateMaintenance(row: Record<string, unknown>) {
  const next = expiryInfo(row.next_date, 30);
  return {
    ...normalizeDates(row),
    next_status: next.status,
    next_days_remaining: next.days_remaining,
  };
}

export async function createVehicleDocument(
  pool: Pool,
  actor: PesvActor,
  input: CreateVehicleDocumentInput,
) {
  const row = await insertEntity(
    pool,
    actor,
    'pesv.vehicle_documents',
    input as Record<string, unknown>,
    VEHICLE_DOC_COLUMNS,
    {
      validate: async (client) => {
        await validateParentRefs(client, actor, input as Record<string, unknown>);
        await assertRef(client, 'pesv.vehicles', input.vehicle_id, actor.tenantId, 'El vehículo');
      },
      createdBy: 'created_by',
      updatedBy: 'updated_by',
    },
  );
  return decorateVehicleDocument(row as Record<string, unknown>);
}

export async function updateVehicleDocument(
  pool: Pool,
  actor: PesvActor,
  id: string,
  input: UpdateVehicleDocumentInput,
) {
  const row = await updateEntity(
    pool,
    actor,
    'pesv.vehicle_documents',
    id,
    input as Record<string, unknown>,
    VEHICLE_DOC_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      updatedBy: 'updated_by',
    },
  );
  return decorateVehicleDocument(row as Record<string, unknown>);
}

export async function deleteVehicleDocument(pool: Pool, actor: PesvActor, id: string) {
  return deleteEntity(pool, actor, 'pesv.vehicle_documents', id, 'Documento vehicular');
}

/* -------------------------------------------------------------------------- */
/* Mantenimiento e inspecciones                                               */
/* -------------------------------------------------------------------------- */

const MAINTENANCE_COLUMNS = [
  'vehicle_id', 'maintenance_type', 'performed_date', 'odometer_km', 'next_date',
  'next_odometer_km', 'workshop', 'cost_cop', 'findings', 'actions',
  'evidence_path', 'evidence_name',
];

export async function listMaintenance(pool: Pool, actor: PesvActor) {
  const rows = await listRows<Record<string, unknown>>(
    pool,
    actor,
    `SELECT vm.*, v.plate AS vehicle_plate, v.vehicle_type, v.brand, v.model,
            v.odometer_km AS vehicle_odometer
       FROM pesv.vehicle_maintenance vm
       JOIN pesv.vehicles v ON v.id = vm.vehicle_id
      WHERE vm.tenant_id = $1
      ORDER BY vm.performed_date DESC, vm.created_at DESC`,
    [actor.tenantId],
  );
  return rows.map((row) => decorateMaintenance(row));
}

export async function createMaintenance(
  pool: Pool,
  actor: PesvActor,
  input: CreateMaintenanceInput,
) {
  const row = await insertEntity(
    pool,
    actor,
    'pesv.vehicle_maintenance',
    {
      ...input,
      maintenance_type: input.maintenance_type ?? 'preventivo',
      cost_cop: input.cost_cop ?? 0,
    },
    MAINTENANCE_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      createdBy: 'created_by',
      updatedBy: 'updated_by',
    },
  );
  return decorateMaintenance(row as Record<string, unknown>);
}

export async function updateMaintenance(
  pool: Pool,
  actor: PesvActor,
  id: string,
  input: UpdateMaintenanceInput,
) {
  const row = await updateEntity(
    pool,
    actor,
    'pesv.vehicle_maintenance',
    id,
    input as Record<string, unknown>,
    MAINTENANCE_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      updatedBy: 'updated_by',
    },
  );
  return decorateMaintenance(row as Record<string, unknown>);
}

export async function deleteMaintenance(pool: Pool, actor: PesvActor, id: string) {
  return deleteEntity(pool, actor, 'pesv.vehicle_maintenance', id, 'Mantenimiento');
}

const INSPECTION_COLUMNS = [
  'vehicle_id', 'driver_id', 'inspection_date', 'inspection_type', 'result',
  'odometer_km', 'checklist', 'findings', 'actions', 'evidence_path',
  'evidence_name', 'inspected_by',
];

export async function listInspections(pool: Pool, actor: PesvActor) {
  const rows = await listRows<Record<string, unknown>>(
    pool,
    actor,
    `SELECT vi.*, v.plate AS vehicle_plate, v.vehicle_type, d.full_name AS driver_name
       FROM pesv.vehicle_inspections vi
       JOIN pesv.vehicles v ON v.id = vi.vehicle_id
       LEFT JOIN pesv.drivers d ON d.id = vi.driver_id
      WHERE vi.tenant_id = $1
      ORDER BY vi.inspection_date DESC, vi.created_at DESC`,
    [actor.tenantId],
  );
  return rows.map(normalizeDates);
}

export async function createInspection(
  pool: Pool,
  actor: PesvActor,
  input: CreateInspectionInput,
) {
  const row = await insertEntity(
    pool,
    actor,
    'pesv.vehicle_inspections',
    {
      ...input,
      inspection_type: input.inspection_type ?? 'preoperacional',
      result: input.result ?? 'approved',
      checklist: input.checklist ?? {},
    },
    INSPECTION_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      createdBy: 'created_by',
      updatedBy: 'updated_by',
    },
  );
  return normalizeDates(row as Record<string, unknown>);
}

export async function updateInspection(
  pool: Pool,
  actor: PesvActor,
  id: string,
  input: UpdateInspectionInput,
) {
  const row = await updateEntity(
    pool,
    actor,
    'pesv.vehicle_inspections',
    id,
    input as Record<string, unknown>,
    INSPECTION_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      updatedBy: 'updated_by',
    },
  );
  return normalizeDates(row as Record<string, unknown>);
}

export async function deleteInspection(pool: Pool, actor: PesvActor, id: string) {
  return deleteEntity(pool, actor, 'pesv.vehicle_inspections', id, 'Inspección');
}

/* -------------------------------------------------------------------------- */
/* Rutas, asignaciones y viajes                                               */
/* -------------------------------------------------------------------------- */

const ROUTE_COLUMNS = [
  'code', 'name', 'origin', 'destination', 'route_type', 'distance_km',
  'estimated_duration_min', 'risk_level', 'road_conditions', 'security_conditions',
  'speed_limits', 'rest_points', 'controls', 'emergency_contacts', 'approval_status',
  'approved_at', 'approved_by', 'review_date', 'notes',
];

export async function listRoutes(pool: Pool, actor: PesvActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const routesResult = await client.query(
        `SELECT * FROM pesv.routes
          WHERE tenant_id = $1
          ORDER BY (approval_status = 'approved') DESC, code`,
        [actor.tenantId],
      );
      const assignmentsResult = await client.query(
        `SELECT ra.*, d.full_name AS driver_name, v.plate AS vehicle_plate
           FROM pesv.route_assignments ra
           JOIN pesv.drivers d ON d.id = ra.driver_id
           JOIN pesv.vehicles v ON v.id = ra.vehicle_id
          WHERE ra.tenant_id = $1
          ORDER BY ra.created_at ASC`,
        [actor.tenantId],
      );
      const assignmentsByRoute = new Map<string, Record<string, unknown>[]>();
      for (const row of assignmentsResult.rows) {
        const list = assignmentsByRoute.get(row.route_id as string) ?? [];
        list.push(normalizeDates(row));
        assignmentsByRoute.set(row.route_id as string, list);
      }
      return routesResult.rows.map((route) => ({
        ...normalizeDates(route),
        assignments: assignmentsByRoute.get(route.id as string) ?? [],
      }));
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createRoute(pool: Pool, actor: PesvActor, input: CreateRouteInput) {
  const row = await insertEntity(
    pool,
    actor,
    'pesv.routes',
    {
      ...input,
      route_type: input.route_type ?? 'urbana',
      risk_level: input.risk_level ?? 'medio',
      approval_status: input.approval_status ?? 'draft',
    },
    ROUTE_COLUMNS,
    { createdBy: 'created_by', updatedBy: 'updated_by' },
  );
  return {
    ...normalizeDates(row as Record<string, unknown>),
    assignments: [],
  };
}

export async function updateRoute(
  pool: Pool,
  actor: PesvActor,
  id: string,
  input: UpdateRouteInput,
) {
  const row = await updateEntity(
    pool,
    actor,
    'pesv.routes',
    id,
    input as Record<string, unknown>,
    ROUTE_COLUMNS,
    { updatedBy: 'updated_by' },
  );
  const routes = await listRoutes(pool, actor);
  return (
    routes.find((route) => route.id === id) ?? {
      ...normalizeDates(row as Record<string, unknown>),
      assignments: [],
    }
  );
}

export async function deleteRoute(pool: Pool, actor: PesvActor, id: string) {
  return deleteEntity(pool, actor, 'pesv.routes', id, 'Ruta');
}

export async function createRouteAssignment(
  pool: Pool,
  actor: PesvActor,
  input: CreateRouteAssignmentInput,
) {
  const row = await insertEntity(
    pool,
    actor,
    'pesv.route_assignments',
    {
      ...input,
      status: input.status ?? 'active',
    },
    ['route_id', 'driver_id', 'vehicle_id', 'schedule', 'valid_from', 'valid_until', 'status', 'notes'],
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      createdBy: 'created_by',
    },
  );
  return normalizeDates(row as Record<string, unknown>);
}

export async function deleteRouteAssignment(pool: Pool, actor: PesvActor, id: string) {
  return deleteEntity(pool, actor, 'pesv.route_assignments', id, 'Asignación de ruta');
}

const TRIP_COLUMNS = [
  'route_id', 'vehicle_id', 'driver_id', 'trip_date', 'departure_time',
  'arrival_time', 'origin', 'destination', 'passengers', 'cargo',
  'initial_odometer', 'final_odometer', 'checklist', 'status', 'incidents', 'notes',
];

export async function listTrips(pool: Pool, actor: PesvActor) {
  const rows = await listRows<Record<string, unknown>>(
    pool,
    actor,
    `SELECT t.*, v.plate AS vehicle_plate, d.full_name AS driver_name,
            r.code AS route_code, r.name AS route_name
       FROM pesv.trips t
       JOIN pesv.vehicles v ON v.id = t.vehicle_id
       JOIN pesv.drivers d ON d.id = t.driver_id
       LEFT JOIN pesv.routes r ON r.id = t.route_id
      WHERE t.tenant_id = $1
      ORDER BY t.trip_date DESC, t.created_at DESC`,
    [actor.tenantId],
  );
  return rows.map(normalizeDates);
}

export async function createTrip(pool: Pool, actor: PesvActor, input: CreateTripInput) {
  const row = await insertEntity(
    pool,
    actor,
    'pesv.trips',
    {
      ...input,
      passengers: input.passengers ?? 0,
      checklist: input.checklist ?? {},
      status: input.status ?? 'planned',
    },
    TRIP_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      createdBy: 'created_by',
      updatedBy: 'updated_by',
    },
  );
  return normalizeDates(row as Record<string, unknown>);
}

export async function updateTrip(
  pool: Pool,
  actor: PesvActor,
  id: string,
  input: UpdateTripInput,
) {
  const row = await updateEntity(
    pool,
    actor,
    'pesv.trips',
    id,
    input as Record<string, unknown>,
    TRIP_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      updatedBy: 'updated_by',
    },
  );
  return normalizeDates(row as Record<string, unknown>);
}

export async function deleteTrip(pool: Pool, actor: PesvActor, id: string) {
  return deleteEntity(pool, actor, 'pesv.trips', id, 'Viaje');
}

/* -------------------------------------------------------------------------- */
/* Capacitaciones                                                             */
/* -------------------------------------------------------------------------- */

const TRAINING_COLUMNS = [
  'title', 'topic', 'training_date', 'hours', 'provider', 'modality',
  'expiry_date', 'driver_ids', 'certificate_path', 'certificate_name', 'notes',
];

export async function listTrainings(pool: Pool, actor: PesvActor) {
  const rows = await listRows<Record<string, unknown>>(
    pool,
    actor,
    `SELECT t.*,
            (SELECT string_agg(d.full_name, ', ' ORDER BY d.full_name)
               FROM pesv.drivers d
              WHERE d.tenant_id = t.tenant_id AND d.id = ANY(t.driver_ids)) AS driver_names
       FROM pesv.trainings t
      WHERE t.tenant_id = $1
      ORDER BY t.training_date DESC, t.created_at DESC`,
    [actor.tenantId],
  );
  return rows.map((row) => {
    const expiry = expiryInfo(row.expiry_date, 30);
    return {
      ...normalizeDates(row),
      expiry_status: expiry.status,
      expiry_days_remaining: expiry.days_remaining,
    };
  });
}

export async function createTraining(
  pool: Pool,
  actor: PesvActor,
  input: CreateTrainingInput,
) {
  const row = await insertEntity(
    pool,
    actor,
    'pesv.trainings',
    {
      ...input,
      hours: input.hours ?? 0,
      modality: input.modality ?? 'presencial',
      driver_ids: input.driver_ids ?? [],
    },
    TRAINING_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      createdBy: 'created_by',
      updatedBy: 'updated_by',
    },
  );
  return normalizeDates(row as Record<string, unknown>);
}

export async function updateTraining(
  pool: Pool,
  actor: PesvActor,
  id: string,
  input: UpdateTrainingInput,
) {
  const row = await updateEntity(
    pool,
    actor,
    'pesv.trainings',
    id,
    input as Record<string, unknown>,
    TRAINING_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      updatedBy: 'updated_by',
    },
  );
  return normalizeDates(row as Record<string, unknown>);
}

export async function deleteTraining(pool: Pool, actor: PesvActor, id: string) {
  return deleteEntity(pool, actor, 'pesv.trainings', id, 'Capacitación');
}

/* -------------------------------------------------------------------------- */
/* Siniestros viales                                                          */
/* -------------------------------------------------------------------------- */

const INCIDENT_COLUMNS = [
  'vehicle_id', 'driver_id', 'route_id', 'incident_date', 'incident_time',
  'location', 'incident_type', 'severity', 'description', 'injuries_count',
  'fatalities', 'insurance_report_number', 'atel_record_id', 'status',
  'actions', 'evidence_path', 'evidence_name',
];

export async function listIncidents(pool: Pool, actor: PesvActor) {
  const rows = await listRows<Record<string, unknown>>(
    pool,
    actor,
    `SELECT ri.*, v.plate AS vehicle_plate, d.full_name AS driver_name,
            r.code AS route_code, r.name AS route_name
       FROM pesv.road_incidents ri
       LEFT JOIN pesv.vehicles v ON v.id = ri.vehicle_id
       LEFT JOIN pesv.drivers d ON d.id = ri.driver_id
       LEFT JOIN pesv.routes r ON r.id = ri.route_id
      WHERE ri.tenant_id = $1
      ORDER BY ri.incident_date DESC, ri.created_at DESC`,
    [actor.tenantId],
  );
  return rows.map(normalizeDates);
}

export async function createIncident(
  pool: Pool,
  actor: PesvActor,
  input: CreateIncidentInput,
) {
  const row = await insertEntity(
    pool,
    actor,
    'pesv.road_incidents',
    {
      ...input,
      incident_type: input.incident_type ?? 'otro',
      severity: input.severity ?? 'leve',
      injuries_count: input.injuries_count ?? 0,
      fatalities: input.fatalities ?? 0,
      status: input.status ?? 'open',
    },
    INCIDENT_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      createdBy: 'created_by',
      updatedBy: 'updated_by',
    },
  );
  return normalizeDates(row as Record<string, unknown>);
}

export async function updateIncident(
  pool: Pool,
  actor: PesvActor,
  id: string,
  input: UpdateIncidentInput,
) {
  const row = await updateEntity(
    pool,
    actor,
    'pesv.road_incidents',
    id,
    input as Record<string, unknown>,
    INCIDENT_COLUMNS,
    {
      validate: (client) => validateParentRefs(client, actor, input as Record<string, unknown>),
      updatedBy: 'updated_by',
    },
  );
  return normalizeDates(row as Record<string, unknown>);
}

export async function deleteIncident(pool: Pool, actor: PesvActor, id: string) {
  return deleteEntity(pool, actor, 'pesv.road_incidents', id, 'Siniestro vial');
}

/* -------------------------------------------------------------------------- */
/* Tablero PESV                                                               */
/* -------------------------------------------------------------------------- */

export async function getPesvOverview(pool: Pool, actor: PesvActor, year: number) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const [
        planResult,
        activitiesResult,
        driversResult,
        vehiclesResult,
        docsResult,
        maintenanceResult,
        inspectionsCountResult,
        routesResult,
        tripsResult,
        trainingsResult,
        incidentsResult,
      ] = await Promise.all([
        client.query(`SELECT * FROM pesv.plans WHERE tenant_id = $1 AND year = $2`, [actor.tenantId, year]),
        client.query(
          `SELECT a.* FROM pesv.plan_activities a
             JOIN pesv.plans p ON p.id = a.plan_id
            WHERE a.tenant_id = $1 AND p.year = $2
            ORDER BY a.due_date NULLS LAST, a.created_at`,
          [actor.tenantId, year],
        ),
        client.query(
          `SELECT id, full_name, status, license_expiry_date, license_categories,
                  medical_exam_expiry_date
             FROM pesv.drivers WHERE tenant_id = $1`,
          [actor.tenantId],
        ),
        client.query(
          `SELECT id, plate, vehicle_type, brand, model, status, odometer_km,
                  next_maintenance_date, next_maintenance_km,
                  documents_expired, documents_warning
             FROM (
               SELECT v.*,
                      (SELECT vm.next_date::text FROM pesv.vehicle_maintenance vm
                        WHERE vm.vehicle_id = v.id AND vm.next_date IS NOT NULL
                        ORDER BY vm.performed_date DESC, vm.created_at DESC LIMIT 1) AS next_maintenance_date,
                      (SELECT vm.next_odometer_km FROM pesv.vehicle_maintenance vm
                        WHERE vm.vehicle_id = v.id AND vm.next_odometer_km IS NOT NULL
                        ORDER BY vm.performed_date DESC, vm.created_at DESC LIMIT 1) AS next_maintenance_km,
                      (SELECT count(*)::int FROM pesv.vehicle_documents vd
                        WHERE vd.vehicle_id = v.id AND vd.expiry_date < CURRENT_DATE) AS documents_expired,
                      (SELECT count(*)::int FROM pesv.vehicle_documents vd
                        WHERE vd.vehicle_id = v.id AND vd.expiry_date >= CURRENT_DATE
                          AND vd.expiry_date <= CURRENT_DATE + 30) AS documents_warning
                 FROM pesv.vehicles v
                WHERE v.tenant_id = $1
             ) x`,
          [actor.tenantId],
        ),
        client.query(
          `SELECT vd.id, vd.document_type, vd.policy_number, vd.expiry_date::text AS expiry_date,
                  v.plate AS vehicle_plate, v.vehicle_type
             FROM pesv.vehicle_documents vd
             JOIN pesv.vehicles v ON v.id = vd.vehicle_id
            WHERE vd.tenant_id = $1
            ORDER BY vd.expiry_date ASC`,
          [actor.tenantId],
        ),
        client.query(
          `SELECT vm.id, vm.vehicle_id, vm.maintenance_type, vm.performed_date::text,
                  vm.next_date::text, vm.next_odometer_km, v.plate AS vehicle_plate,
                  v.odometer_km AS vehicle_odometer
             FROM (
               SELECT DISTINCT ON (vm.vehicle_id) vm.*
                 FROM pesv.vehicle_maintenance vm
                WHERE vm.tenant_id = $1 AND vm.next_date IS NOT NULL
                ORDER BY vm.vehicle_id, vm.performed_date DESC, vm.created_at DESC
             ) vm
             JOIN pesv.vehicles v ON v.id = vm.vehicle_id
            WHERE v.status <> 'retired'`,
          [actor.tenantId],
        ),
        client.query(
          `SELECT count(*)::int AS total,
                  count(*) FILTER (WHERE inspection_date >= date_trunc('month', CURRENT_DATE)::date)::int AS this_month,
                  count(*) FILTER (WHERE result <> 'approved')::int AS with_findings
             FROM pesv.vehicle_inspections WHERE tenant_id = $1`,
          [actor.tenantId],
        ),
        client.query(
          `SELECT id, code, name, approval_status, risk_level, review_date::text
             FROM pesv.routes WHERE tenant_id = $1`,
          [actor.tenantId],
        ),
        client.query(
          `SELECT id, trip_date::text, status, origin, destination
             FROM pesv.trips WHERE tenant_id = $1`,
          [actor.tenantId],
        ),
        client.query(
          `SELECT id, title, training_date::text, expiry_date::text
             FROM pesv.trainings WHERE tenant_id = $1`,
          [actor.tenantId],
        ),
        client.query(
          `SELECT id, incident_date::text, incident_type, severity, status
             FROM pesv.road_incidents WHERE tenant_id = $1`,
          [actor.tenantId],
        ),
      ]);

      const plan = planResult.rows[0] ? normalizeDates(planResult.rows[0]) : null;
      const activities = activitiesResult.rows.map(normalizeDates);
      const activeActs = activities.filter((a) => a.status !== 'cancelled');
      const doneActs = activeActs.filter((a) => a.status === 'done').length;

      const drivers = driversResult.rows.map(decorateDriver);
      const driverCounts = {
        total: drivers.length,
        active: drivers.filter((d) => d.status === 'active').length,
        license_expired: drivers.filter((d) => d.license_status === 'expired').length,
        license_warning: drivers.filter((d) => d.license_status === 'warning').length,
        license_missing: drivers.filter((d) => d.license_status === 'missing').length,
        medical_expired: drivers.filter((d) => d.medical_status === 'expired').length,
        medical_warning: drivers.filter((d) => d.medical_status === 'warning').length,
      };

      const vehicles = vehiclesResult.rows.map((v) => ({
        ...normalizeDates(v),
        maintenance_status: expiryInfo(v.next_maintenance_date, 30).status,
      }));
      const docs = docsResult.rows.map((d) => {
        const info = expiryInfo(d.expiry_date, 30);
        return { ...normalizeDates(d), status: info.status, days_remaining: info.days_remaining };
      });
      const maintenance = maintenanceResult.rows.map((m) => {
        const info = expiryInfo(m.next_date, 30);
        return {
          ...normalizeDates(m),
          next_status: info.status,
          next_days_remaining: info.days_remaining,
          odometer_due:
            m.next_odometer_km !== null &&
            m.vehicle_odometer !== null &&
            Number(m.vehicle_odometer) >= Number(m.next_odometer_km),
        };
      });
      const inspections = inspectionsCountResult.rows[0] ?? { total: 0, this_month: 0, with_findings: 0 };
      const routes = routesResult.rows;
      const trips = tripsResult.rows;
      const trainings = trainingsResult.rows.map((t) => ({
        ...normalizeDates(t),
        expiry_status: expiryInfo(t.expiry_date, 30).status,
      }));
      const incidents = incidentsResult.rows;

      type Alert = {
        severity: 'overdue' | 'warning' | 'info';
        category: string;
        title: string;
        detail: string;
        due_date: string | null;
        tab: string;
      };
      const alerts: Alert[] = [];
      for (const d of drivers) {
        if (d.status === 'inactive') continue;
        if (d.license_status === 'expired') {
          alerts.push({
            severity: 'overdue', category: 'Licencia de conducción',
            title: `Licencia vencida · ${String(d.full_name)}`,
            detail: `Venció el ${dateOnly(d.license_expiry_date)}.`,
            due_date: dateOnly(d.license_expiry_date), tab: 'drivers',
          });
        } else if (d.license_status === 'warning') {
          alerts.push({
            severity: 'warning', category: 'Licencia de conducción',
            title: `Licencia por vencer · ${String(d.full_name)}`,
            detail: `Vence en ${d.license_days_remaining} días (${dateOnly(d.license_expiry_date)}).`,
            due_date: dateOnly(d.license_expiry_date), tab: 'drivers',
          });
        } else if (d.license_status === 'missing') {
          alerts.push({
            severity: 'warning', category: 'Licencia de conducción',
            title: `Conductor sin licencia registrada · ${String(d.full_name)}`,
            detail: 'Registra número, categorías y fecha de vencimiento.',
            due_date: null, tab: 'drivers',
          });
        }
        if (d.medical_status === 'expired' && d.status === 'active') {
          alerts.push({
            severity: 'overdue', category: 'Examen médico',
            title: `EMO de conductor vencido · ${String(d.full_name)}`,
            detail: `Venció el ${dateOnly(d.medical_exam_expiry_date)}.`,
            due_date: dateOnly(d.medical_exam_expiry_date), tab: 'drivers',
          });
        } else if (d.medical_status === 'warning' && d.status === 'active') {
          alerts.push({
            severity: 'warning', category: 'Examen médico',
            title: `EMO de conductor por vencer · ${String(d.full_name)}`,
            detail: `Vence en ${d.medical_days_remaining} días.`,
            due_date: dateOnly(d.medical_exam_expiry_date), tab: 'drivers',
          });
        }
      }
      for (const doc of docs) {
        if (doc.status === 'expired') {
          alerts.push({
            severity: 'overdue', category: 'Documento vehicular',
            title: `${String(doc.vehicle_plate)} · documento vencido`,
            detail: `${String(doc.document_type)} venció el ${String(doc.expiry_date)}.`,
            due_date: String(doc.expiry_date), tab: 'documents',
          });
        } else if (doc.status === 'warning') {
          alerts.push({
            severity: 'warning', category: 'Documento vehicular',
            title: `${String(doc.vehicle_plate)} · documento por vencer`,
            detail: `${String(doc.document_type)} vence en ${doc.days_remaining} días (${String(doc.expiry_date)}).`,
            due_date: String(doc.expiry_date), tab: 'documents',
          });
        }
      }
      for (const m of maintenance) {
        if (m.next_status === 'expired') {
          alerts.push({
            severity: 'overdue', category: 'Mantenimiento',
            title: `Mantenimiento vencido · ${String(m.vehicle_plate)}`,
            detail: `Programado para ${String(m.next_date)}.`,
            due_date: String(m.next_date), tab: 'maintenance',
          });
        } else if (m.next_status === 'warning') {
          alerts.push({
            severity: 'warning', category: 'Mantenimiento',
            title: `Mantenimiento próximo · ${String(m.vehicle_plate)}`,
            detail: `Programado para ${String(m.next_date)} (${m.next_days_remaining} días).`,
            due_date: String(m.next_date), tab: 'maintenance',
          });
        }
        if (m.odometer_due) {
          alerts.push({
            severity: 'warning', category: 'Mantenimiento',
            title: `Mantenimiento por kilometraje · ${String(m.vehicle_plate)}`,
            detail: `Odómetro actual ${String(m.vehicle_odometer)} km; próximo servicio a los ${String(m.next_odometer_km)} km.`,
            due_date: null, tab: 'maintenance',
          });
        }
      }
      for (const a of activeActs) {
        if (a.status !== 'done' && a.due_date) {
          const info = expiryInfo(a.due_date, 30);
          if (info.status === 'expired' || info.status === 'warning') {
            alerts.push({
              severity: info.status === 'expired' ? 'overdue' : 'warning',
              category: 'Plan PESV',
              title: `Actividad del plan ${info.status === 'expired' ? 'vencida' : 'por vencer'} · ${String(a.title)}`,
              detail: `Fecha objetivo ${String(a.due_date)}.`,
              due_date: String(a.due_date), tab: 'plan',
            });
          }
        }
      }
      for (const r of routes) {
        if (r.approval_status !== 'approved') {
          alerts.push({
            severity: 'warning', category: 'Rutas',
            title: `Ruta sin aprobar · ${String(r.code)}`,
            detail: 'La matriz de riesgo debe estar aprobada para operar.',
            due_date: null, tab: 'routes',
          });
        } else if (r.review_date && expiryInfo(r.review_date, 30).status !== 'valid') {
          const info = expiryInfo(r.review_date, 30);
          alerts.push({
            severity: info.status === 'expired' ? 'overdue' : 'warning',
            category: 'Rutas',
            title: `Revisión de ruta ${info.status === 'expired' ? 'vencida' : 'próxima'} · ${String(r.code)}`,
            detail: `Revisión programada para ${String(r.review_date)}.`,
            due_date: String(r.review_date), tab: 'routes',
          });
        }
      }
      for (const t of trainings) {
        if (t.expiry_status === 'expired' || t.expiry_status === 'warning') {
          alerts.push({
            severity: t.expiry_status === 'expired' ? 'overdue' : 'warning',
            category: 'Capacitación',
            title: `Capacitación ${t.expiry_status === 'expired' ? 'vencida' : 'por vencer'} · ${String(t.title)}`,
            detail: `Vigencia hasta ${String(t.expiry_date)}.`,
            due_date: String(t.expiry_date), tab: 'trainings',
          });
        }
      }
      const severityOrder = { overdue: 0, warning: 1, info: 2 };
      alerts.sort((a, b) => {
        const bySeverity = severityOrder[a.severity] - severityOrder[b.severity];
        if (bySeverity !== 0) return bySeverity;
        return (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999');
      });

      return {
        year,
        plan,
        plan_progress: {
          total: activeActs.length,
          done: doneActs,
          in_progress: activeActs.filter((a) => a.status === 'in_progress').length,
          pending: activeActs.filter((a) => a.status === 'pending').length,
          pct: activeActs.length > 0 ? Math.round((doneActs * 100) / activeActs.length) : 0,
        },
        activities,
        counts: {
          drivers: driverCounts,
          vehicles: {
            total: vehicles.length,
            active: vehicles.filter((v) => v.status === 'active').length,
            maintenance: vehicles.filter((v) => v.status === 'maintenance').length,
            out_of_service: vehicles.filter((v) => v.status === 'out_of_service').length,
          },
          documents: {
            total: docs.length,
            valid: docs.filter((d) => d.status === 'valid').length,
            warning: docs.filter((d) => d.status === 'warning').length,
            expired: docs.filter((d) => d.status === 'expired').length,
          },
          maintenance: {
            total: maintenance.length,
            overdue: maintenance.filter((m) => m.next_status === 'expired').length,
            warning: maintenance.filter((m) => m.next_status === 'warning').length,
            odometer_due: maintenance.filter((m) => m.odometer_due).length,
          },
          inspections,
          routes: {
            total: routes.length,
            approved: routes.filter((r) => r.approval_status === 'approved').length,
            draft: routes.filter((r) => r.approval_status === 'draft').length,
            suspended: routes.filter((r) => r.approval_status === 'suspended').length,
          },
          trips: {
            total: trips.length,
            planned: trips.filter((t) => t.status === 'planned').length,
            completed: trips.filter((t) => t.status === 'completed').length,
          },
          trainings: {
            total: trainings.length,
            valid: trainings.filter((t) => t.expiry_status === 'valid' || t.expiry_status === 'missing').length,
            warning: trainings.filter((t) => t.expiry_status === 'warning').length,
            expired: trainings.filter((t) => t.expiry_status === 'expired').length,
          },
          incidents: {
            total: incidents.length,
            open: incidents.filter((i) => i.status === 'open').length,
            severe: incidents.filter((i) => i.severity === 'grave' || i.severity === 'mortal').length,
          },
        },
        alerts,
        upcoming_documents: docs.filter((d) => d.status !== 'valid').slice(0, 12),
        upcoming_maintenance: maintenance.filter((m) => m.next_status !== 'valid' || m.odometer_due).slice(0, 12),
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
