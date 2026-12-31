import { managementYearSql } from './management-year.js';
import { prepareAtelFollowUp } from './atel-follow-up.js';
import { validateExecutionAction } from './execution-follow-up.js';
import { syncManagementRecordToPlan } from './plan-sync.js';
import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  CreateManagementRecordInput,
  UpdateManagementRecordInput,
} from './management-schemas.js';
import { assertCycleEditable } from './year.js';
import { colombiaYear } from '../../../lib/dates.js';
import { resolveResponsibilityIdentity } from './responsibility-identity.js';

export interface ManagementActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export interface ManagementFilters {
  year?: number;
  recordType?: string;
  status?: string;
  standardCode?: string;
  riskAssessmentId?: string;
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

function addDaysIso(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

async function clearAbsenceShifts(
  client: PoolClient,
  tenantId: string,
  requestId: string,
): Promise<void> {
  await client.query(
    `UPDATE nm.shift_assignments
        SET status = 'scheduled',
            absence_request_id = NULL,
            absence_type = NULL,
            updated_at = now()
      WHERE tenant_id = $1
        AND absence_request_id = $2
        AND deleted_at IS NULL`,
    [tenantId, requestId],
  );
}

interface AtelSyncRecord {
  id: string;
  recordType: string;
  title: string;
  metadata: Record<string, unknown>;
  startDate: string | null;
  employeeId: string | null;
  siteId: string | null;
  evidencePath: string | null;
  evidenceName: string | null;
  deleted?: boolean;
}

/**
 * Mantiene sincronizados los eventos AT/EL con el cuadro de turnos:
 * - Si el evento proviene de una novedad del colaborador, solo se vincula.
 * - Si SST registra un AT/EL con días de incapacidad, se crea/actualiza una
 *   incapacidad aprobada de origen ARL y se marcan los turnos del rango.
 * - Si se eliminan los días o el evento, se revierte la ausencia generada.
 */
export async function syncAtelAbsence(
  client: PoolClient,
  actor: ManagementActor,
  record: AtelSyncRecord,
): Promise<void> {
  if (record.recordType !== 'atel') {
    // Otros registros de gestión no administran ausencias del cuadro.
    const linkedOther = await client.query<{ id: string }>(
      `SELECT id FROM hr.employee_requests
        WHERE tenant_id = $1 AND sst_event_id = $2 AND deleted_at IS NULL
        LIMIT 1`,
      [actor.tenantId, record.id],
    );
    if (!linkedOther.rows[0]) return;
    await clearAbsenceShifts(client, actor.tenantId, linkedOther.rows[0].id);
    await client.query(
      `UPDATE hr.employee_requests
          SET deleted_at = now(), updated_at = now()
        WHERE id = $1 AND tenant_id = $2`,
      [linkedOther.rows[0].id, actor.tenantId],
    );
    return;
  }

  const metadata = record.metadata ?? {};
  const sourceRequestId =
    typeof metadata.source_request_id === 'string'
      ? metadata.source_request_id
      : null;
  if (metadata.source_request_id != null && !sourceRequestId) {
    throw new AppError('bad_request', 'Identificador de novedad inválido.', 400);
  }
  if (!record.deleted) {
    for (const key of ['lost_days', 'charged_days']) {
      const raw = metadata[key] ?? 0;
      const days = Number(raw);
      if (!['string', 'number'].includes(typeof raw) || !Number.isSafeInteger(days) || days < 0) {
        throw new AppError('bad_request', 'Los días deben ser números enteros no negativos.', 400);
      }
    }
    if (metadata.event_type === 'Incidente' &&
        (sourceRequestId || Number(metadata.lost_days) > 0 || Number(metadata.charged_days) > 0)) {
      throw new AppError('bad_request', 'Revisa el tipo de evento. Un incidente no admite días ni una incapacidad vinculada.', 400);
    }
  }
  if (sourceRequestId) {
    if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(sourceRequestId)) {
      throw new AppError('bad_request', 'Identificador de novedad inválido.', 400);
    }
    if (record.deleted) {
      // La novedad pertenece a TH. Retirar el evento no modifica sus turnos.
      await client.query(
        `UPDATE hr.employee_requests SET sst_event_id = NULL, updated_at = now()
          WHERE id = $1 AND tenant_id = $2 AND sst_event_id = $3 AND deleted_at IS NULL`,
        [sourceRequestId, actor.tenantId, record.id],
      );
      return;
    }
    const source = await client.query(
      `UPDATE hr.employee_requests
          SET sst_event_id = $3, updated_at = now()
        WHERE id = $1 AND tenant_id = $2 AND employee_id = $4
          AND deleted_at IS NULL AND status = 'approved'
          AND (request_type = 'soat' OR (request_type = 'incapacidad' AND incapacity_origin = 'arl'))
          AND (sst_event_id IS NULL OR sst_event_id = $3)
        RETURNING id`,
      [sourceRequestId, actor.tenantId, record.id, record.employeeId],
    );
    if (source.rowCount !== 1) {
      throw new AppError('conflict', 'La novedad no corresponde al trabajador, no está disponible o ya tiene otro evento. Actualiza la lista.', 409);
    }
    return;
  }

  const linkedResult = await client.query<{
    id: string;
    employee_id: string;
    start_date: string | null;
    end_date: string | null;
  }>(
    `SELECT id, employee_id, start_date::text, end_date::text
       FROM hr.employee_requests
      WHERE tenant_id = $1
        AND sst_event_id = $2
        AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 1`,
    [actor.tenantId, record.id],
  );
  const linked = linkedResult.rows[0] ?? null;

  const lostDays = Math.max(
    0,
    Math.floor(Number(metadata.lost_days ?? 0) || 0),
  );
  const eligible =
    !record.deleted &&
    record.recordType === 'atel' &&
    Boolean(record.employeeId) &&
    Boolean(record.startDate) &&
    lostDays > 0;

  if (!eligible) {
    if (!linked) return;
    await clearAbsenceShifts(client, actor.tenantId, linked.id);
    await client.query(
      `UPDATE hr.employee_requests
          SET deleted_at = now(), updated_at = now()
        WHERE id = $1 AND tenant_id = $2`,
      [linked.id, actor.tenantId],
    );
    return;
  }

  const employeeResult = await client.query<{ site_id: string }>(
    `SELECT site_id FROM hr.employees
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [record.employeeId, actor.tenantId],
  );
  const employee = employeeResult.rows[0];
  if (!employee) {
    if (linked) {
      await clearAbsenceShifts(client, actor.tenantId, linked.id);
      await client.query(
        `UPDATE hr.employee_requests
            SET deleted_at = now(), updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [linked.id, actor.tenantId],
      );
    }
    return;
  }

  const startDate = record.startDate!;
  const endDate = addDaysIso(startDate, lostDays - 1);
  const eventType =
    typeof metadata.event_type === 'string' && metadata.event_type
      ? metadata.event_type === 'EL'
        ? 'Enfermedad laboral'
        : metadata.event_type === 'Incidente'
          ? 'Incidente'
          : 'Accidente de trabajo'
      : 'Evento AT/EL';
  const subject =
    eventType === 'Enfermedad laboral'
      ? 'Incapacidad por enfermedad laboral'
      : eventType === 'Incidente'
        ? 'Incapacidad por incidente'
        : 'Incapacidad por accidente de trabajo';
  const description = record.title;
  const documentPath = record.evidencePath ?? null;
  const documentName = record.evidenceName ?? null;

  let settingsResult: { rows: Array<{ arl_pct: number | null }> };
  try {
    settingsResult = await client.query<{ arl_pct: number | null }>(
      `SELECT arl_pct::float8 FROM nm.shift_settings WHERE tenant_id = $1`,
      [actor.tenantId],
    );
  } catch {
    settingsResult = { rows: [] };
  }
  const arlPct = settingsResult.rows[0]?.arl_pct ?? 100;

  let requestId: string;
  if (linked) {
    await clearAbsenceShifts(client, actor.tenantId, linked.id);
    await client.query(
      `UPDATE hr.employee_requests
          SET employee_id = $3,
              site_id = $4,
              subject = $5,
              description = $6,
              start_date = $7::date,
              end_date = $8::date,
              document_path = COALESCE($9, document_path),
              document_name = COALESCE($10, document_name),
              document_mime = CASE WHEN $9::text IS NOT NULL THEN 'application/pdf'
                                   ELSE document_mime END,
              status = 'approved',
              reviewed_by = $11,
              reviewed_at = COALESCE(reviewed_at, now()),
              review_notes = 'Generada automáticamente desde el evento AT/EL.',
              incapacity_origin = 'arl',
              payment_rule = 'arl_100',
              payment_percentage = $12,
              deleted_at = NULL,
              updated_at = now()
        WHERE id = $1 AND tenant_id = $2`,
      [
        linked.id,
        actor.tenantId,
        record.employeeId,
        employee.site_id,
        subject,
        description,
        startDate,
        endDate,
        documentPath,
        documentName,
        actor.userId,
        arlPct,
      ],
    );
    requestId = linked.id;
  } else {
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO hr.employee_requests
         (tenant_id, employee_id, site_id, request_type, subject, description,
          start_date, end_date, document_path, document_name, document_mime,
          document_size, status, reviewed_by, reviewed_at, review_notes,
          incapacity_origin, payment_rule, payment_percentage, sst_event_id)
       VALUES (
         $1, $2, $3, 'incapacidad'::app.employee_request_type, $4, $5,
         $6::date, $7::date, $8, $9,
         CASE WHEN $8::text IS NOT NULL THEN 'application/pdf' ELSE NULL END,
         NULL, 'approved', $10, now(),
         'Generada automáticamente desde el evento AT/EL.',
         'arl', 'arl_100', $11, $12
       )
       RETURNING id`,
      [
        actor.tenantId,
        record.employeeId,
        employee.site_id,
        subject,
        description,
        startDate,
        endDate,
        documentPath,
        documentName,
        actor.userId,
        arlPct,
        record.id,
      ],
    );
    requestId = inserted.rows[0]!.id;
  }

  await client.query(
    `UPDATE nm.shift_assignments
        SET status = 'incapacidad',
            absence_type = 'incapacidad',
            absence_request_id = $3,
            updated_at = now()
      WHERE tenant_id = $1
        AND employee_id = $2
        AND deleted_at IS NULL
        AND shift_date BETWEEN $4::date AND $5::date`,
    [actor.tenantId, record.employeeId, requestId, startDate, endDate],
  );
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
      const where = ['r.tenant_id = $1', 'r.deleted_at IS NULL', "r.metadata->>'source' IS DISTINCT FROM 'document_review'"];

      if (filters.year !== undefined) {
        params.push(filters.year);
        where.push(`${managementYearSql} = $${params.length}`);
      }
      if (filters.riskAssessmentId) {
        params.push(filters.riskAssessmentId);
        where.push(`r.metadata->>'risk_assessment_id' = $${params.length}`);
      }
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
        `SELECT r.id, ${managementYearSql} AS year, r.record_type, r.standard_codes, r.title, r.description,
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

export async function validateRelocationFollowUp(
  client: PoolClient, tenant: string,
  input: { record_type: string; metadata?: Record<string, unknown>; status?: string;
    start_date?: string | null; due_date?: string | null; evidence_path?: string | null },
  previous?: Record<string, unknown>,
) {
  const meta = input.metadata;
  if (previous && (previous.source === 'job_relocation' || meta?.source === 'job_relocation') &&
      (previous.source !== meta?.source || previous.relocation_id !== meta?.relocation_id ||
       (previous.status === 'cancelled' && input.status !== 'cancelled'))) {
    throw new AppError('conflict', 'No se puede cambiar el vínculo con la reubicación.', 409);
  }
  if (meta?.source !== 'job_relocation') return;
  const id = meta.relocation_id;
  if (input.record_type !== 'mejora' || typeof id !== 'string' ||
      !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) {
    throw new AppError('bad_request', 'Referencia de reubicación inválida.', 400);
  }
  const { rows } = await client.query<{site: string; start: string}>(
    `SELECT destination_site_id AS site, effective_date::text AS start
       FROM hr.job_relocations
      WHERE tenant_id=$1 AND id=$2 AND deleted_at IS NULL AND status='applied'
        AND (app.has_tenant_wide_access() OR app.is_site_accessible(destination_site_id))
      FOR UPDATE`, [tenant, id]);
  const move = rows[0];
  if (!move) throw new AppError('conflict', 'Reubicación aplicada no disponible.', 409);
  if (!previous) {
    const existing = await client.query(
      `SELECT id FROM sst.management_records WHERE tenant_id=$1 AND deleted_at IS NULL
        AND record_type='mejora' AND status<>'cancelled'
        AND metadata->>'source'='job_relocation' AND metadata->>'relocation_id'=$2 LIMIT 1`,
      [tenant, id]);
    if (existing.rows.length) throw new AppError('conflict', 'El traslado ya tiene seguimiento.', 409);
  }
  if (!input.due_date || input.start_date !== move.start || input.due_date < move.start ||
      typeof meta.responsible !== 'string' || !meta.responsible.trim()) {
    throw new AppError('bad_request', 'Conserva la fecha del traslado e indica responsable y plazo.', 400);
  }
  if ((input.status === 'completed' || input.status === 'verified') &&
      (!input.evidence_path?.trim() || meta.effectiveness !== 'Eficaz' ||
       typeof meta.follow_up !== 'string' || !meta.follow_up.trim())) {
    throw new AppError('bad_request', 'El cierre requiere seguimiento, eficacia y evidencia.', 400);
  }
  return move.site;
}

// El disparador atel_event_year usa la fecha del suceso al escribir.
// Validar la misma vigencia antes de guardar, conservando el control del año original.
function eventMetadata(start: string, metadata?: Record<string, unknown>): Record<string, unknown> {
  return { ...metadata, year: Number(start.slice(0, 4)) };
}

function managementRecordYear(record: {
  metadata?: Record<string, unknown> | null;
  due_date?: string | null;
  start_date?: string | null;
  created_at?: string | null;
}): number {
  const meta = record.metadata;
  const rawYear = meta?.year ?? meta?.sve_year;
  if (meta?.year != null && meta.sve_year != null && String(meta.year) !== String(meta.sve_year)) {
    throw new AppError('bad_request', 'La vigencia del SVE debe coincidir con la del registro.', 400);
  }
  const metaYear =
    typeof rawYear === 'number'
      ? rawYear
      : typeof rawYear === 'string' && /^\d{4}$/.test(rawYear)
        ? Number(rawYear)
        : null;
  if (metaYear && Number.isInteger(metaYear) && metaYear >= 2020 && metaYear <= 2100) return metaYear;
  if (rawYear != null) throw new AppError('bad_request', 'Vigencia de gestión inválida.', 400);
  if (!record.due_date && !record.start_date && record.created_at)
    return colombiaYear(new Date(record.created_at));
  // En SVE el plazo del siguiente examen puede caer en el año siguiente.
  const sve = String(meta?.sve) === 'true' || Boolean(meta?.sve_program);
  const date = (sve && record.start_date) || record.due_date || record.start_date || record.created_at || '';
  const year = Number(date.slice(0, 4));
  return year >= 2020 && year <= 2100 ? year : colombiaYear();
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
      if (input.metadata?.source === 'document_review') throw new AppError('forbidden', 'Usa el registro documental.', 403);
      if (input.record_type === 'atel' && input.start_date) {
        input = { ...input, metadata: eventMetadata(input.start_date, input.metadata) };
      }
      await validateExecutionAction(client, actor.tenantId, input);
      await assertCycleEditable(
        client,
        actor.tenantId,
        managementRecordYear({
          metadata: input.metadata,
          due_date: input.due_date,
          start_date: input.start_date,
        }),
      );
      await prepareAtelFollowUp(client, actor.tenantId, input);
      const destination = await validateRelocationFollowUp(client, actor.tenantId, input);
      if (destination) input = { ...input, site_id: destination };
      await assertStandardCodes(client, input.standard_codes);
      await assertSite(client, actor.tenantId, input.site_id);
      await assertEmployee(client, actor.tenantId, input.responsible_employee_id);
      await assertMembership(client, actor.tenantId, input.responsible_user_id);
      const responsibility = await resolveResponsibilityIdentity(
        client,
        actor.tenantId,
        input.responsible_employee_id,
        input.responsible_user_id,
      );
      input = {
        ...input,
        responsible_employee_id: responsibility.employeeId,
        responsible_user_id: responsibility.userId,
      };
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
      const recordId = result.rows[0]!.id;
      await syncAtelAbsence(client, actor, {
        id: recordId,
        recordType: input.record_type,
        deleted: input.status === 'cancelled',
        title: input.title,
        metadata: input.metadata ?? {},
        startDate: input.start_date ?? null,
        employeeId: input.responsible_employee_id ?? null,
        siteId: input.site_id ?? null,
        evidencePath: input.evidence_path ?? null,
        evidenceName: input.evidence_name ?? null,
      });
      await syncManagementRecordToPlan(
        client,
        actor.tenantId,
        recordId,
        actor.userId,
      );
      return { id: recordId };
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
        created_at: string;
      }>(
        `SELECT id, site_id, record_type, standard_codes, title, description,
                responsible_user_id, responsible_employee_id,
                start_date::text, due_date::text, status, progress,
                evidence_path, evidence_name, signed_date::text, metadata,
                created_at::text
           FROM sst.management_records
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL AND metadata->>'source' IS DISTINCT FROM 'document_review' FOR UPDATE`,
        [id, actor.tenantId],
      );
      const current = existing.rows[0];
      if (!current) {
        throw new AppError('not_found', 'Registro de gestión no encontrado', 404);
      }

      const originalYear = managementRecordYear(current);
      await assertCycleEditable(client, actor.tenantId, originalYear);
      // Una reprogramación por sí sola conserva la vigencia anterior, incluso para datos históricos.
      const metadata = input.metadata ?? current.metadata;
      const merged = {
        ...current,
        ...input,
        metadata: { ...metadata, year: metadata.year ?? originalYear } as Record<string, unknown>,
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
      if (merged.record_type === 'atel' && merged.start_date) {
        merged.metadata = eventMetadata(merged.start_date, merged.metadata);
      }
      if (current.record_type === 'atel') {
        const sourceId = current.metadata?.source_request_id;
        if ((sourceId ?? null) !== (merged.metadata?.source_request_id ?? null) ||
            (sourceId && merged.record_type !== 'atel')) {
          throw new AppError('bad_request', 'Conserva la novedad original del evento AT/EL.', 400);
        }
      }
      if (merged.metadata?.source === 'document_review') throw new AppError('forbidden', 'Usa el registro documental.', 403);
      await validateExecutionAction(client, actor.tenantId, merged, current);
      await assertCycleEditable(
        client,
        actor.tenantId,
        managementRecordYear({
          metadata: merged.metadata,
          due_date: merged.due_date,
          start_date: merged.start_date,
          created_at: current.created_at,
        }),
      );
      await prepareAtelFollowUp(client, actor.tenantId, merged, current);
      const destination = await validateRelocationFollowUp(client, actor.tenantId, merged, { ...current.metadata, status: current.status });
      if (destination) merged.site_id = destination;
      await assertStandardCodes(client, merged.standard_codes);
      await assertSite(client, actor.tenantId, merged.site_id);
      await assertEmployee(client, actor.tenantId, merged.responsible_employee_id);
      await assertMembership(client, actor.tenantId, merged.responsible_user_id);
      const responsibility = await resolveResponsibilityIdentity(
        client,
        actor.tenantId,
        merged.responsible_employee_id,
        merged.responsible_user_id,
      );
      merged.responsible_employee_id = responsibility.employeeId;
      merged.responsible_user_id = responsibility.userId;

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
      await syncAtelAbsence(client, actor, {
        id,
        recordType: merged.record_type ?? current.record_type,
        deleted: merged.status === 'cancelled',
        title: merged.title ?? current.title,
        metadata: merged.metadata ?? {},
        startDate: merged.start_date ?? null,
        employeeId: merged.responsible_employee_id ?? null,
        siteId: merged.site_id ?? null,
        evidencePath: merged.evidence_path ?? null,
        evidenceName: merged.evidence_name ?? null,
      });
      await syncManagementRecordToPlan(client, actor.tenantId, id, actor.userId);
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
        title: string;
        metadata: Record<string, unknown>;
        start_date: string | null;
        responsible_employee_id: string | null;
        site_id: string | null;
        evidence_path: string | null;
        evidence_name: string | null;
        due_date: string | null;
        created_at: string;
      }>(
        `SELECT record_type, title, metadata, start_date::text, due_date::text,
                responsible_employee_id, site_id, evidence_path, evidence_name,
                created_at::text
           FROM sst.management_records
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL AND metadata->>'source' IS DISTINCT FROM 'document_review' FOR UPDATE`,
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
      await assertCycleEditable(
        client,
        actor.tenantId,
        managementRecordYear({
          metadata: current.metadata,
          due_date: current.due_date,
          start_date: current.start_date,
          created_at: current.created_at,
        }),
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
      await syncAtelAbsence(client, actor, {
        id,
        recordType: current.record_type,
        title: current.title,
        metadata: current.metadata ?? {},
        startDate: current.start_date,
        employeeId: current.responsible_employee_id,
        siteId: current.site_id,
        evidencePath: current.evidence_path,
        evidenceName: current.evidence_name,
        deleted: true,
      });
      await syncManagementRecordToPlan(client, actor.tenantId, id, actor.userId);
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
