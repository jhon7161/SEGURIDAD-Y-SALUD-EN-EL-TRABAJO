import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import { logMedicalAccess } from './access-log.js';
import { examDatesSchema } from './schemas.js';
import type {
  CreateExamInput,
  RecommendationInput,
  UpdateExamInput,
  UpdateRecommendationInput,
} from './schemas.js';

export interface EmoActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

/**
 * Una recomendación con fecha de fin pasada deja de estar vigente aunque
 * todavía no se haya actualizado su estado manualmente.
 */
const EFFECTIVE_RECOMMENDATION_STATUS = `CASE
  WHEN r.status = 'active'
   AND NOT r.is_permanent
   AND r.end_date IS NOT NULL
   AND r.end_date < CURRENT_DATE
  THEN 'expired'
  ELSE r.status
END`;

async function ctx(client: PoolClient, actor: EmoActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

export type MedicalAccessLevel = 'full' | 'self' | 'status';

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

/**
 * Resuelve el alcance clínico del usuario.
 *
 * - full: sst.medical.read, detalle de toda la empresa.
 * - self: sst.medical.self, solo su propio expediente.
 * - status: sst.medical.status, estado sin concepto ni documentos.
 *
 * Si un usuario acumula varios roles, prevalece el alcance más amplio.
 */
async function medicalAccessLevel(
  client: PoolClient,
): Promise<MedicalAccessLevel> {
  const result = await client.query<{
    full: boolean;
    self: boolean;
    status: boolean;
  }>(
    `SELECT app.has_permission('sst.medical.read') AS full,
            app.has_permission('sst.medical.self') AS self,
            app.has_permission('sst.medical.status') AS status`,
  );
  const access = result.rows[0];
  if (access?.full) return 'full';
  if (access?.self) return 'self';
  if (access?.status) return 'status';
  throw new AppError(
    'forbidden',
    'Tu rol no tiene permiso para consultar exámenes médicos',
    403,
  );
}

async function requireClinicalRead(
  client: PoolClient,
  action: string,
): Promise<void> {
  if (await hasPermission(client, 'sst.medical.read')) return;
  throw new AppError(
    'forbidden',
    `Tu rol no tiene permiso para ${action}`,
    403,
  );
}


async function refresh(client: PoolClient, tenantId: string) {
  await client.query('SELECT app.refresh_compliance_statuses($1)', [tenantId]);
}

async function syncExamCompliance(
  client: PoolClient,
  actor: EmoActor,
  examId: string,
  employeeId: string,
  input: {
    title: string;
    document_path?: string | null;
    next_exam_date?: string | null;
  },
) {
  const existing = await client.query<{ id: string }>(
    `SELECT id FROM hr.document_compliance
      WHERE tenant_id = $1 AND source_type = 'occupational_exam'
        AND source_id = $2 AND deleted_at IS NULL`,
    [actor.tenantId, examId],
  );

  if (existing.rows[0]) {
    await client.query(
      `UPDATE hr.document_compliance
          SET title = $1,
              file_path = COALESCE($2, file_path),
              expires_at = $3::date,
              grace_ends_at = CASE WHEN $3::date IS NULL THEN NULL ELSE $3::date + 30 END,
              blocks_shift = true,
              updated_at = now()
        WHERE id = $4`,
      [input.title, input.document_path ?? null, input.next_exam_date ?? null, existing.rows[0].id],
    );
    return;
  }

  await client.query(
    `INSERT INTO hr.document_compliance
       (tenant_id, employee_id, document_type, responsible_area, is_required,
        blocks_shift, title, file_path, expires_at, last_uploaded_at, created_by,
        source_type, source_id)
     VALUES ($1,$2,'occupational_exam','sst',true,true,$3,$4,$5::date,
             CASE WHEN $4::text IS NULL THEN NULL ELSE now() END,$6,
             'occupational_exam',$7)`,
    [actor.tenantId, employeeId, input.title, input.document_path ?? null,
     input.next_exam_date ?? null, actor.userId, examId],
  );
}

const EMO_TYPE_LABELS: Record<string, string> = {
  ingreso: 'de ingreso',
  periodica: 'periódico',
  post_incapacidad: 'post-incapacidad',
  egreso: 'de egreso',
  reubicacion: 'de reubicación',
};

async function notifyExamScheduled(
  client: PoolClient,
  actor: EmoActor,
  input: {
    examId: string;
    employeeId: string;
    examType: string;
    scheduledDate: string;
  },
): Promise<boolean> {
  const employee = await client.query<{
    user_id: string | null;
    name: string;
  }>(
    `SELECT user_id,
            trim(first_name || ' ' || coalesce(last_name, '')) AS name
       FROM hr.employees
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [input.employeeId, actor.tenantId],
  );
  const row = employee.rows[0];
  if (!row?.user_id) return false;
  const typeLabel = EMO_TYPE_LABELS[input.examType] ?? input.examType;
  await client.query(
    `INSERT INTO hr.notifications
       (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
     VALUES ($1, $2, 'emo.scheduled', $3, $4, 'occupational_exam', $5)`,
    [
      actor.tenantId,
      row.user_id,
      `Examen médico ocupacional ${typeLabel} programado`,
      `Tu examen médico ocupacional ${typeLabel} está programado para el ${input.scheduledDate}. Revisa la fecha y confirma con SST.`,
      input.examId,
    ],
  );
  return true;
}

export async function notifyUpcomingExams(
  pool: Pool,
  actor: EmoActor,
  days: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const exams = await client.query<{
        id: string;
        exam_type: string;
        scheduled_date: string;
        user_id: string;
      }>(
        `SELECT x.id, x.exam_type::text, x.scheduled_date::text, e.user_id
           FROM sst.occupational_exams x
           JOIN hr.employees e ON e.id = x.employee_id
          WHERE x.tenant_id = $1
            AND x.deleted_at IS NULL
            AND x.status IN ('pending', 'scheduled')
            AND x.scheduled_date BETWEEN current_date
              AND current_date + ($2::int * interval '1 day')
            AND e.user_id IS NOT NULL
            AND NOT EXISTS (
              SELECT 1
                FROM hr.notifications n
               WHERE n.tenant_id = $1
                 AND n.recipient_user_id = e.user_id
                 AND n.kind = 'emo.reminder'
                 AND n.entity_type = 'occupational_exam'
                 AND n.entity_id = x.id
                 AND n.created_at > now() - interval '24 hours'
            )
          ORDER BY x.scheduled_date`,
        [actor.tenantId, days],
      );
      for (const exam of exams.rows) {
        const typeLabel = EMO_TYPE_LABELS[exam.exam_type] ?? exam.exam_type;
        await client.query(
          `INSERT INTO hr.notifications
             (tenant_id, recipient_user_id, kind, title, message, entity_type, entity_id)
           VALUES ($1, $2, 'emo.reminder', $3, $4, 'occupational_exam', $5)`,
          [
            actor.tenantId,
            exam.user_id,
            'Recordatorio de examen médico ocupacional',
            `Tienes un examen médico ocupacional ${typeLabel} programado para el ${exam.scheduled_date}. Confirma tu asistencia con SST.`,
            exam.id,
          ],
        );
      }
      return { total: exams.rowCount, notified: exams.rowCount };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export interface EmoPersonResult {
  id: string;
  kind: 'employee' | 'candidate';
  name: string;
  document_type: string | null;
  document_number: string | null;
  site_id: string | null;
  site_name: string | null;
  position_id: string | null;
  position_name: string | null;
  employment_status: string | null;
  has_active_user: boolean;
  vacancy_title: string | null;
  application_status: string | null;
}

/**
 * Busca personas para programar un EMO sin cargar la lista completa.
 *
 * Incluye colaboradores con o sin cuenta y candidatos con una postulación
 * activa. La consulta se resuelve en base de datos y está limitada a 50
 * resultados; el frontend solo la dispara desde 2 caracteres.
 */
export async function searchEmoPeople(
  pool: Pool,
  actor: EmoActor,
  search: string,
  limit = 20,
): Promise<{ items: EmoPersonResult[]; total: number }> {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<EmoPersonResult>(
        `SELECT id, kind, name, document_type, document_number, site_id,
                site_name, position_id, position_name, employment_status,
                has_active_user, vacancy_title, application_status
           FROM app.search_emo_people($1, $2, $3)`,
        [actor.tenantId, search, limit],
      );
      return { items: result.rows, total: result.rowCount ?? 0 };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function listExams(
  pool: Pool,
  actor: EmoActor,
  filters: {
    employeeId?: string;
    status?: string;
    employeeSearch?: string;
    examType?: string;
    concept?: string;
    pending?: boolean;
    withRestrictions?: boolean;
    withRecommendations?: boolean;
    trackAccess?: boolean;
  } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const access = await medicalAccessLevel(client);
      const params: unknown[] = [actor.tenantId];
      const where = [
        'x.tenant_id = $1',
        'x.deleted_at IS NULL',
        '(x.candidate_id IS NOT NULL OR e.id IS NOT NULL)',
        '(app.has_tenant_wide_access() OR x.site_id IS NULL OR app.is_site_accessible(x.site_id))',
      ];
      if (access === 'status') {
        if (filters.concept || filters.withRestrictions) {
          throw new AppError(
            'forbidden',
            'Tu rol solo puede consultar el estado de los exámenes, no su detalle clínico',
            403,
          );
        }
      }
      if (access === 'self') {
        where.push('x.employee_id = app.current_employee_id()');
      }
      if (filters.employeeId) {
        params.push(filters.employeeId);
        where.push(`x.employee_id = $${params.length}`);
      }
      if (filters.status) {
        params.push(filters.status);
        where.push(`x.status = $${params.length}::app.emo_status`);
      }
      if (filters.employeeSearch) {
        params.push(`%${filters.employeeSearch}%`);
        where.push(
          `(COALESCE(e.first_name, '') ILIKE $${params.length}
            OR COALESCE(e.last_name, '') ILIKE $${params.length}
            OR COALESCE(e.document_number, '') ILIKE $${params.length}
            OR COALESCE(ci.candidate_name, '') ILIKE $${params.length}
            OR COALESCE(ci.document_number, '') ILIKE $${params.length})`,
        );
      }
      if (filters.examType) {
        params.push(filters.examType);
        where.push(`x.exam_type = $${params.length}::app.emo_type`);
      }
      if (filters.concept) {
        params.push(filters.concept);
        where.push(`x.concept = $${params.length}::app.emo_concept`);
      }
      if (filters.pending) {
        where.push(
          `(x.status IN ('pending','scheduled')
            OR (x.next_exam_date IS NOT NULL AND x.next_exam_date <= CURRENT_DATE))`,
        );
      }
      if (filters.withRestrictions) {
        where.push(
          `EXISTS (
             SELECT 1 FROM sst.occupational_recommendations rr
              WHERE rr.tenant_id = x.tenant_id
                AND rr.employee_id = x.employee_id
                AND rr.kind = 'restriction'
                AND rr.status = 'active'
                AND rr.deleted_at IS NULL
                AND (rr.is_permanent OR rr.end_date IS NULL OR rr.end_date >= CURRENT_DATE)
           )`,
        );
      }
      if (filters.withRecommendations) {
        where.push(
          `EXISTS (
             SELECT 1 FROM sst.occupational_recommendations rr
              WHERE rr.tenant_id = x.tenant_id
                AND rr.employee_id = x.employee_id
                AND rr.kind = 'recommendation'
                AND rr.status = 'active'
                AND rr.deleted_at IS NULL
                AND (rr.is_permanent OR rr.end_date IS NULL OR rr.end_date >= CURRENT_DATE)
           )`,
        );
      }
      const clinicalColumns = `x.provider_name, x.concept::text AS concept,
                x.result_summary, x.document_path,
                x.recommendations_document_path,
                x.next_exam_date::text AS next_exam_date, x.notes,
                x.created_at,
                (
                  SELECT count(*)::int FROM sst.occupational_recommendations rr
                   WHERE rr.tenant_id = x.tenant_id
                     AND rr.employee_id = x.employee_id
                     AND rr.kind = 'restriction'
                     AND rr.status = 'active'
                     AND rr.deleted_at IS NULL
                     AND (rr.is_permanent OR rr.end_date IS NULL OR rr.end_date >= CURRENT_DATE)
                ) AS active_restrictions`;
      const statusColumns = `x.provider_name,
                NULL::text AS concept,
                NULL::text AS result_summary,
                NULL::text AS document_path,
                NULL::text AS recommendations_document_path,
                x.next_exam_date::text AS next_exam_date,
                NULL::text AS notes,
                x.created_at,
                0 AS active_restrictions`;
      const columns = `x.id, x.employee_id, x.candidate_id,
                COALESCE(
                  NULLIF(trim(e.first_name || ' ' || COALESCE(e.last_name, '')), ''),
                  ci.candidate_name,
                  'Persona sin nombre'
                ) AS employee_name,
                COALESCE(e.document_number, ci.document_number) AS document_number,
                CASE WHEN x.employee_id IS NOT NULL THEN 'employee' ELSE 'candidate' END AS person_kind,
                ci.vacancy_title,
                ci.application_status,
                x.site_id, s.name AS site_name,
                x.area_id, a.name AS area_name,
                COALESCE(e.position_id, ci.position_id) AS position_id,
                p.name AS position_name,
                x.exam_type::text AS exam_type,
                x.status::text AS status,
                x.scheduled_date::text AS scheduled_date,
                x.performed_date::text AS performed_date,
                ${access === 'status' ? statusColumns : clinicalColumns}`;
      const fromWhere = `FROM sst.occupational_exams x
           LEFT JOIN hr.employees e ON e.id = x.employee_id
           LEFT JOIN LATERAL app.emo_candidate_info(x.candidate_id, x.tenant_id) ci ON true
           LEFT JOIN core.sites s ON s.id = x.site_id
           LEFT JOIN core.areas a ON a.id = x.area_id
           LEFT JOIN core.positions p ON p.id = COALESCE(e.position_id, ci.position_id)
          WHERE ${where.join(' AND ')}`;

      // Los filtros rápidos representan listas de trabajadores, no de
      // exámenes: se conserva solo el registro más reciente de cada uno.
      const orderBy = 'COALESCE(x.scheduled_date, x.created_at::date) DESC';
      const query =
        filters.pending || filters.withRestrictions
          ? `SELECT * FROM (
               SELECT DISTINCT ON (COALESCE(x.employee_id, x.candidate_id)) ${columns}
               ${fromWhere}
               ORDER BY COALESCE(x.employee_id, x.candidate_id), ${orderBy}
             ) q
             ORDER BY q.scheduled_date DESC NULLS LAST, q.created_at DESC`
          : `SELECT ${columns} ${fromWhere} ORDER BY ${orderBy}`;

      const r = await client.query(query, params);
      if (filters.trackAccess && access !== 'status' && r.rows.length > 0) {
        const first = r.rows[0] as { employee_id?: string };
        await logMedicalAccess(client, actor, {
          accessKind: 'list',
          employeeId: access === 'self' ? first.employee_id ?? null : null,
          metadata: {
            scope: access,
            rows: r.rows.length,
            pending: Boolean(filters.pending),
            exam_type: filters.examType ?? null,
          },
        });
      }
      return { items: r.rows, access };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function createExam(
  pool: Pool,
  actor: EmoActor,
  input: CreateExamInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const clinicalInput =
        input.concept !== undefined ||
        input.result_summary !== undefined ||
        input.document_path !== undefined ||
        input.recommendations_document_path !== undefined ||
        input.notes !== undefined;
      if (clinicalInput) {
        await requireClinicalRead(
          client,
          'registrar el detalle clínico del examen',
        );
      }
      assertTenantStoragePath(actor.tenantId, input.document_path);
      assertTenantStoragePath(
        actor.tenantId,
        input.recommendations_document_path,
      );
      let siteId = input.site_id ?? null;
      let areaId = input.area_id ?? null;
      const employeeId = input.employee_id ?? null;
      const candidateId = input.candidate_id ?? null;
      let candidateRiskLevel: string | null = null;

      if (employeeId && candidateId) {
        throw new AppError(
          'bad_request',
          'Indica un colaborador o un candidato, no ambos',
          400,
        );
      }

      if (employeeId) {
        const employee = await client.query<{ id: string; site_id: string; area_id: string | null }>(
          `SELECT id, site_id, area_id FROM hr.employees
            WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
          [employeeId, actor.tenantId],
        );
        if (employee.rowCount === 0) throw new AppError('bad_request', 'El colaborador no existe', 400);
        siteId = siteId ?? employee.rows[0]!.site_id;
        areaId = areaId ?? employee.rows[0]!.area_id;
      }

      if (candidateId) {
        const candidate = await client.query<{
          candidate_id: string;
          site_id: string | null;
          area_id: string | null;
          risk_level: string | null;
          vacancy_title: string | null;
          application_status: string | null;
        }>(
          `SELECT candidate_id, site_id, area_id, risk_level,
                  vacancy_title, application_status
             FROM app.emo_candidate_info($1, $2)`,
          [candidateId, actor.tenantId],
        );
        const row = candidate.rows[0];
        if (!row) {
          throw new AppError('bad_request', 'El candidato no existe', 400);
        }
        if (
          row.application_status === 'rejected' ||
          row.application_status === 'hired'
        ) {
          throw new AppError(
            'conflict',
            'El candidato no tiene un proceso de selección activo',
            409,
          );
        }
        if (row.site_id) {
          const access = await client.query<{ allowed: boolean }>(
            `SELECT app.has_tenant_wide_access()
                    OR app.is_site_accessible($1) AS allowed`,
            [row.site_id],
          );
          if (!access.rows[0]?.allowed) {
            throw new AppError(
              'forbidden',
              'No tienes acceso a la sede del proceso de selección',
              403,
            );
          }
        }
        siteId = siteId ?? row.site_id;
        areaId = areaId ?? row.area_id;
        candidateRiskLevel = row.risk_level;
      }

      let nextExamDate = input.next_exam_date ?? null;
      if (
        input.exam_type === 'periodica' &&
        !nextExamDate &&
        (employeeId || candidateId)
      ) {
        let level = candidateRiskLevel;
        if (employeeId) {
          const risk = await client.query<{ risk_level: string | null }>(
            `SELECT COALESCE(p.risk_level::text, s.risk_level::text) AS risk_level
               FROM hr.employees e
               JOIN core.sites s ON s.id = e.site_id
               LEFT JOIN core.positions p ON p.id = e.position_id
              WHERE e.id = $1 AND e.tenant_id = $2`,
            [employeeId, actor.tenantId],
          );
          level = risk.rows[0]?.risk_level ?? null;
        }
        const months = level === 'IV' || level === 'V' ? 6 : 12;
        const base = input.performed_date
          ? new Date(`${input.performed_date}T00:00:00`)
          : new Date();
        base.setMonth(base.getMonth() + months);
        nextExamDate = base.toISOString().slice(0, 10);
      }

      const r = await client.query<{ id: string }>(
        `INSERT INTO sst.occupational_exams
           (tenant_id, employee_id, candidate_id, site_id, area_id, exam_type,
            status, scheduled_date, performed_date, provider_name, concept,
            result_summary, document_path, recommendations_document_path,
            next_exam_date, notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6::app.emo_type,$7::app.emo_status,$8,$9,$10,
                 $11::app.emo_concept,$12,$13,$14,$15,$16,$17)
         RETURNING id`,
        [actor.tenantId, employeeId, candidateId, siteId, areaId,
         input.exam_type, input.status, input.scheduled_date ?? null,
         input.performed_date ?? null, input.provider_name ?? null,
         input.concept ?? null, input.result_summary ?? null,
         input.document_path ?? null, input.recommendations_document_path ?? null,
         nextExamDate, input.notes ?? null, actor.userId],
      );
      const examId = r.rows[0]!.id;

      if (employeeId && input.scheduled_date) {
        await notifyExamScheduled(client, actor, {
          examId,
          employeeId,
          examType: input.exam_type,
          scheduledDate: input.scheduled_date,
        });
      }

      if (employeeId && (nextExamDate || input.document_path)) {
        const employeeName = await client.query<{ name: string }>(
          `SELECT first_name || ' ' || COALESCE(last_name, '') AS name
             FROM hr.employees WHERE id = $1`,
          [employeeId],
        );
        await syncExamCompliance(client, actor, examId, employeeId, {
          title: `EMO ${input.exam_type} · ${employeeName.rows[0]?.name ?? ''}`.trim(),
          document_path: input.document_path ?? null,
          next_exam_date: nextExamDate,
        });
      }
      await refresh(client, actor.tenantId);
      return { id: examId };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function updateExam(
  pool: Pool,
  actor: EmoActor,
  id: string,
  input: UpdateExamInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const clinicalInput =
        input.concept !== undefined ||
        input.result_summary !== undefined ||
        input.document_path !== undefined ||
        input.recommendations_document_path !== undefined ||
        input.notes !== undefined;
      if (clinicalInput) {
        await requireClinicalRead(
          client,
          'actualizar el detalle clínico del examen',
        );
      }
      assertTenantStoragePath(actor.tenantId, input.document_path);
      assertTenantStoragePath(
        actor.tenantId,
        input.recommendations_document_path,
      );
      if (input.status !== undefined || input.scheduled_date !== undefined ||
          input.performed_date !== undefined) {
        // El bloqueo mantiene estable la versión que completa los campos omitidos del PATCH.
        const existing = await client.query<{
          exam_type: string; status: string;
          scheduled_date: string | null; performed_date: string | null;
        }>(
          `SELECT exam_type::text, status::text, scheduled_date::text, performed_date::text
             FROM sst.occupational_exams
            WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
            FOR UPDATE`,
          [id, actor.tenantId],
        );
        const row = existing.rows[0];
        if (!row) throw new AppError('not_found', 'Examen no encontrado', 404);
        const dates = examDatesSchema.safeParse({
          exam_type: row.exam_type,
          status: input.status ?? row.status,
          scheduled_date: input.scheduled_date === undefined ? row.scheduled_date : input.scheduled_date,
          performed_date: input.performed_date === undefined ? row.performed_date : input.performed_date,
        });
        if (!dates.success) {
          throw new AppError('bad_request', dates.error.issues[0]!.message, 400);
        }
      }
      const fields: string[] = [];
      const vals: unknown[] = [];
      let i = 1;
      const simple: (keyof UpdateExamInput)[] = [
        'provider_name',
        'result_summary',
        'document_path',
        'recommendations_document_path',
        'notes',
      ];
      for (const key of simple) {
        if (input[key] !== undefined) {
          fields.push(`${key} = $${i++}`);
          vals.push(input[key]);
        }
      }
      if (input.status !== undefined) {
        fields.push(`status = $${i++}::app.emo_status`);
        vals.push(input.status);
      }
      if (input.concept !== undefined) {
        fields.push(`concept = $${i++}::app.emo_concept`);
        vals.push(input.concept);
      }
      for (const key of ['scheduled_date','performed_date','next_exam_date'] as const) {
        if (input[key] !== undefined) {
          fields.push(`${key} = $${i++}`);
          vals.push(input[key]);
        }
      }
      if (fields.length === 0) throw new AppError('bad_request', 'Sin campos', 400);
      vals.push(id, actor.tenantId);
      const r = await client.query<{
        id: string;
        employee_id: string | null;
        exam_type: string;
        next_exam_date: string | null;
      }>(
        `UPDATE sst.occupational_exams
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${i++} AND tenant_id = $${i} AND deleted_at IS NULL
          RETURNING id, employee_id, exam_type::text AS exam_type,
                    next_exam_date::text AS next_exam_date`,
        vals,
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Examen no encontrado', 404);
      const exam = r.rows[0]!;
      if (exam.employee_id && input.scheduled_date) {
        await notifyExamScheduled(client, actor, {
          examId: exam.id,
          employeeId: exam.employee_id,
          examType: exam.exam_type,
          scheduledDate: input.scheduled_date,
        });
      }
      if (exam.employee_id && (input.next_exam_date !== undefined || input.document_path !== undefined)) {
        await syncExamCompliance(client, actor, exam.id, exam.employee_id, {
          title: `EMO ${exam.exam_type}`,
          document_path: input.document_path ?? null,
          next_exam_date:
            input.next_exam_date !== undefined
              ? input.next_exam_date
              : exam.next_exam_date,
        });
      }
      await refresh(client, actor.tenantId);
      return { id: exam.id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function listRecommendations(
  pool: Pool,
  actor: EmoActor,
  filters: {
    employeeId?: string;
    examId?: string;
    kind?: string;
    status?: string;
    trackAccess?: boolean;
  } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const access = await medicalAccessLevel(client);
      if (access === 'status') return { items: [], access };
      const params: unknown[] = [actor.tenantId];
      const where = ['r.tenant_id = $1', 'r.deleted_at IS NULL'];
      if (access === 'self') {
        where.push('r.employee_id = app.current_employee_id()');
      }
      if (filters.employeeId) {
        params.push(filters.employeeId);
        where.push(`r.employee_id = $${params.length}`);
      }
      if (filters.examId) {
        params.push(filters.examId);
        where.push(`r.exam_id = $${params.length}`);
      }
      if (filters.kind) {
        params.push(filters.kind);
        where.push(`r.kind = $${params.length}::app.recommendation_kind`);
      }
      if (filters.status) {
        params.push(filters.status);
        where.push(`${EFFECTIVE_RECOMMENDATION_STATUS} = $${params.length}`);
      }
      const r = await client.query(
        `SELECT r.id, r.exam_id, r.employee_id,
                e.first_name || ' ' || COALESCE(e.last_name, '') AS employee_name,
                r.kind::text AS kind, r.description, r.is_permanent,
                r.start_date::text AS start_date, r.end_date::text AS end_date,
                r.max_risk_level::text AS max_risk_level,
                ${EFFECTIVE_RECOMMENDATION_STATUS} AS status,
                r.notes, r.created_at,
                x.document_path AS ips_document_path,
                x.recommendations_document_path
           FROM sst.occupational_recommendations r
           JOIN hr.employees e ON e.id = r.employee_id
           LEFT JOIN sst.occupational_exams x
             ON x.id = r.exam_id
            AND x.tenant_id = r.tenant_id
            AND x.deleted_at IS NULL
          WHERE ${where.join(' AND ')}
          ORDER BY r.created_at DESC`,
        params,
      );
      if (filters.trackAccess && r.rows.length > 0) {
        const first = r.rows[0] as { employee_id?: string };
        await logMedicalAccess(client, actor, {
          accessKind: 'exam_detail',
          employeeId: access === 'self' ? first.employee_id ?? null : null,
          metadata: { scope: access, source: 'recommendations', rows: r.rows.length },
        });
      }
      return { items: r.rows, access };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function createRecommendation(
  pool: Pool,
  actor: EmoActor,
  input: RecommendationInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query<{ id: string }>(
        `INSERT INTO sst.occupational_recommendations
           (tenant_id, exam_id, employee_id, kind, description, is_permanent,
            start_date, end_date, max_risk_level, notes, created_by)
         VALUES ($1,$2,$3,$4::app.recommendation_kind,$5,$6,$7,$8,
                 $9::app.risk_level,$10,$11)
         RETURNING id`,
        [actor.tenantId, input.exam_id ?? null, input.employee_id,
         input.kind, input.description, input.is_permanent,
         input.start_date ?? null, input.end_date ?? null,
         input.max_risk_level ?? null,
         input.notes ?? null, actor.userId],
      );
      const recId = r.rows[0]!.id;
      await client.query(
        `INSERT INTO hr.document_compliance
           (tenant_id, employee_id, document_type, responsible_area, is_required,
            blocks_shift, title, expires_at, created_by, source_type, source_id)
         VALUES ($1,$2,$3::app.compliance_document_type,'sst',false,false,$4,$5::date,$6,
                 'recommendation',$7)`,
        [actor.tenantId, input.employee_id,
         input.kind === 'restriction' ? 'restriction' : 'recommendation',
         input.description.slice(0, 200), input.end_date ?? null,
         actor.userId, recId],
      );
      await refresh(client, actor.tenantId);
      return { id: recId };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function updateRecommendation(
  pool: Pool,
  actor: EmoActor,
  id: string,
  input: UpdateRecommendationInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const fields: string[] = [];
      const vals: unknown[] = [];
      let i = 1;
      for (const key of ['description','is_permanent','start_date','end_date','max_risk_level','status','notes'] as const) {
        if (input[key] !== undefined) {
          fields.push(`${key} = $${i++}`);
          vals.push(input[key]);
        }
      }
      if (fields.length === 0) throw new AppError('bad_request', 'Sin campos', 400);
      vals.push(id, actor.tenantId);
      const r = await client.query(
        `UPDATE sst.occupational_recommendations
            SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${i++} AND tenant_id = $${i} AND deleted_at IS NULL
          RETURNING id`,
        vals,
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Recomendación no encontrada', 404);
      if (input.end_date !== undefined) {
        await client.query(
          `UPDATE hr.document_compliance
              SET expires_at = $1::date,
                  grace_ends_at = CASE WHEN $1::date IS NULL THEN NULL ELSE $1::date + 30 END,
                  status = CASE WHEN $1::date IS NULL THEN 'valid'::app.compliance_status ELSE status END,
                  updated_at = now()
            WHERE tenant_id = $2 AND source_type = 'recommendation'
              AND source_id = $3 AND deleted_at IS NULL`,
          [input.end_date, actor.tenantId, id],
        );
      }
      await refresh(client, actor.tenantId);
      return { id: r.rows[0].id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export interface MedicalAccessLogEntry {
  id: string;
  occurred_at: string;
  access_kind: string;
  document_kind: string | null;
  actor_email: string | null;
  actor_name: string | null;
  employee_name: string | null;
  employee_document: string | null;
  exam_type: string | null;
  metadata: Record<string, unknown> | null;
}

/**
 * Bitácora de consultas al detalle clínico. Solo la ve quien tiene
 * sst.medical.read; el trabajador no puede ver quién consultó su expediente.
 */
export async function listMedicalAccessLog(
  pool: Pool,
  actor: EmoActor,
  limit = 100,
): Promise<{ items: MedicalAccessLogEntry[] }> {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<MedicalAccessLogEntry>(
        `SELECT l.id::text,
                l.occurred_at,
                l.access_kind,
                l.document_kind,
                m.email AS actor_email,
                m.full_name AS actor_name,
                e.first_name || ' ' || COALESCE(e.last_name, '') AS employee_name,
                e.document_number AS employee_document,
                x.exam_type::text AS exam_type,
                l.metadata
           FROM sst.medical_access_log l
           LEFT JOIN core.memberships m ON m.id = l.membership_id
           LEFT JOIN hr.employees e ON e.id = l.employee_id
           LEFT JOIN sst.occupational_exams x ON x.id = l.exam_id
          WHERE l.tenant_id = $1
          ORDER BY l.occurred_at DESC
          LIMIT $2`,
        [actor.tenantId, limit],
      );
      return { items: result.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}
