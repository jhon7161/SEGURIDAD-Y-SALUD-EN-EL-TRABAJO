import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  CreateSelectionInterviewInput,
  UpdateSelectionInterviewInput,
} from './interview-schemas.js';

export interface InterviewActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export interface SelectionInterview {
  id: string;
  application_id: string;
  stage_id: string | null;
  interview_type: string;
  platform: string;
  meeting_url: string | null;
  meeting_code: string | null;
  meeting_password: string | null;
  location: string | null;
  scheduled_at: string;
  duration_minutes: number;
  interviewer_user_id: string | null;
  interviewer_user_name: string | null;
  interviewer_employee_id: string | null;
  interviewer_employee_name: string | null;
  status: string;
  candidate_confirmed: boolean;
  score: number | null;
  recommendation: string | null;
  strengths: string | null;
  concerns: string | null;
  feedback: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  candidate_name: string;
  candidate_email: string;
  candidate_phone: string | null;
  document_type: string;
  document_number: string;
  application_status: string;
  company_name: string;
  vacancy_id: string;
  vacancy_title: string;
  site_id: string | null;
  site_name: string | null;
  area_id: string | null;
  area_name: string | null;
  position_id: string | null;
  position_name: string | null;
  position_risk_level: string | null;
  position_risk_count: number;
  job_profile_id: string | null;
  job_profile_name: string | null;
}

const INTERVIEW_SELECT = `i.id, i.application_id, i.stage_id, i.interview_type,
  i.platform, i.meeting_url, i.meeting_code, i.meeting_password, i.location,
  to_char(i.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS scheduled_at,
  i.duration_minutes,
  i.interviewer_user_id,
  coalesce(mu.full_name, mu.email) AS interviewer_user_name,
  i.interviewer_employee_id,
  trim(ie.first_name || ' ' || coalesce(ie.last_name, '')) AS interviewer_employee_name,
  i.status, i.candidate_confirmed, i.score::float8, i.recommendation,
  i.strengths, i.concerns, i.feedback, i.notes,
  i.created_at::text, i.updated_at::text,
  c.full_name AS candidate_name, c.email::text AS candidate_email, c.phone AS candidate_phone,
  c.document_type::text AS document_type, c.document_number,
  a.status::text AS application_status,
  tn.display_name AS company_name,
  v.id AS vacancy_id, v.title AS vacancy_title,
  r.site_id, s.name AS site_name,
  r.area_id, ar.name AS area_name,
  r.position_id, p.name AS position_name, p.risk_level::text AS position_risk_level,
  r.job_profile_id, jp.name AS job_profile_name,
  (
    SELECT count(*)::int
      FROM sst.risk_assessments ra
     WHERE ra.tenant_id = i.tenant_id
       AND ra.position_id = p.id
       AND ra.deleted_at IS NULL
       AND ra.status IN ('activo', 'revisado')
  ) AS position_risk_count`;

const INTERVIEW_FROM = `FROM hr.selection_interviews i
  JOIN hr.applications a ON a.id = i.application_id
  JOIN core.tenants tn ON tn.id = i.tenant_id
  JOIN hr.candidates c ON c.id = a.candidate_id
  JOIN hr.vacancies v ON v.id = a.vacancy_id
  LEFT JOIN hr.job_requisitions r ON r.id = v.requisition_id
  LEFT JOIN core.sites s ON s.id = r.site_id
  LEFT JOIN core.areas ar ON ar.id = r.area_id AND ar.deleted_at IS NULL
  LEFT JOIN core.positions p ON p.id = r.position_id AND p.deleted_at IS NULL
  LEFT JOIN hr.job_profiles jp ON jp.id = r.job_profile_id AND jp.deleted_at IS NULL
  LEFT JOIN core.memberships mu
    ON mu.user_id = i.interviewer_user_id AND mu.tenant_id = i.tenant_id
  LEFT JOIN hr.employees ie
    ON ie.id = i.interviewer_employee_id AND ie.tenant_id = i.tenant_id`;

async function assertMembership(
  client: PoolClient,
  tenantId: string,
  userId: string | null | undefined,
): Promise<void> {
  if (!userId) return;
  const result = await client.query(
    `SELECT 1 FROM core.memberships
      WHERE user_id = $1 AND tenant_id = $2
        AND status = 'active' AND deleted_at IS NULL`,
    [userId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('bad_request', 'El entrevistador no pertenece a la empresa', 400);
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
    throw new AppError('bad_request', 'El entrevistador no pertenece a la empresa', 400);
  }
}

function validateMeetingContext(input: {
  platform: string;
  meeting_url?: string | null;
  meeting_code?: string | null;
  location?: string | null;
}): void {
  if (input.platform === 'presencial' && !input.location?.trim()) {
    throw new AppError(
      'bad_request',
      'Indica la dirección o lugar de la entrevista presencial',
      400,
    );
  }
  if (
    input.platform !== 'presencial' &&
    !input.meeting_url &&
    !input.meeting_code
  ) {
    throw new AppError(
      'bad_request',
      'Agrega el enlace o código de la reunión',
      400,
    );
  }
}

async function ensureInterviewStage(
  client: PoolClient,
  tenantId: string,
  applicationId: string,
  actor: InterviewActor,
): Promise<{ id: string; status: string }> {
  const existing = await client.query<{ id: string; status: string }>(
    `SELECT id, status
       FROM hr.selection_stages
      WHERE tenant_id = $1 AND application_id = $2 AND stage_type = 'interview'
      ORDER BY stage_order, created_at
      LIMIT 1`,
    [tenantId, applicationId],
  );
  if (existing.rows[0]) return existing.rows[0];

  const created = await client.query<{ id: string; status: string }>(
    `INSERT INTO hr.selection_stages
       (tenant_id, application_id, stage_name, stage_type, stage_order, status,
        reviewer_id)
     VALUES ($1, $2, 'Entrevista', 'interview', 2, 'pending', $3)
     RETURNING id, status`,
    [tenantId, applicationId, actor.userId],
  );
  return created.rows[0]!;
}

export async function listSelectionInterviews(
  pool: Pool,
  actor: InterviewActor,
  filters: {
    applicationId?: string;
    status?: string;
    from?: string;
    to?: string;
    upcoming?: boolean;
    search?: string;
  } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const params: unknown[] = [actor.tenantId];
      const where = ['i.tenant_id = $1', 'i.deleted_at IS NULL'];
      if (filters.applicationId) {
        params.push(filters.applicationId);
        where.push(`i.application_id = $${params.length}`);
      }
      if (filters.status) {
        params.push(filters.status);
        where.push(`i.status = $${params.length}`);
      }
      if (filters.from) {
        params.push(filters.from);
        where.push(`i.scheduled_at >= $${params.length}::timestamptz`);
      }
      if (filters.to) {
        params.push(filters.to);
        where.push(`i.scheduled_at <= $${params.length}::timestamptz`);
      }
      if (filters.upcoming) {
        where.push(`i.status = 'scheduled' AND i.scheduled_at >= now()`);
      }
      if (filters.search) {
        params.push(`%${filters.search}%`);
        where.push(
          `(c.full_name || ' ' || c.document_number || ' ' || v.title) ILIKE $${params.length}`,
        );
      }
      const result = await client.query<SelectionInterview>(
        `SELECT ${INTERVIEW_SELECT}
           ${INTERVIEW_FROM}
          WHERE ${where.join(' AND ')}
          ORDER BY
            CASE i.status WHEN 'scheduled' THEN 1 WHEN 'completed' THEN 2 ELSE 3 END,
            i.scheduled_at ASC`,
        params,
      );
      return { items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function assertApplication(
  client: PoolClient,
  tenantId: string,
  applicationId: string,
): Promise<{ id: string; status: string }> {
  const result = await client.query<{ id: string; status: string }>(
    `SELECT a.id, a.status::text AS status
       FROM hr.applications a
      WHERE a.id = $1 AND a.tenant_id = $2 AND a.deleted_at IS NULL`,
    [applicationId, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Postulación no encontrada', 404);
  }
  if (['rejected', 'hired'].includes(row.status)) {
    throw new AppError(
      'conflict',
      'No se puede agendar entrevista para una postulación cerrada',
      409,
    );
  }
  return row;
}

export async function createSelectionInterview(
  pool: Pool,
  actor: InterviewActor,
  applicationId: string,
  input: CreateSelectionInterviewInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const application = await assertApplication(
        client,
        actor.tenantId,
        applicationId,
      );
      // Si no se indica entrevistador, la entrevista la realiza quien la agenda.
      const interviewerUserId =
        input.interviewer_user_id ??
        (input.interviewer_employee_id ? null : actor.userId);
      await assertMembership(client, actor.tenantId, interviewerUserId);
      await assertEmployee(client, actor.tenantId, input.interviewer_employee_id);
      validateMeetingContext(input);

      if (['received', 'screening'].includes(application.status)) {
        const screening = await client.query<{ id: string; status: string }>(
          `SELECT id, status
             FROM hr.selection_stages
            WHERE tenant_id = $1 AND application_id = $2
              AND stage_type = 'screening'
            ORDER BY stage_order, created_at
            LIMIT 1`,
          [actor.tenantId, applicationId],
        );
        let screeningStage = screening.rows[0];
        if (!screeningStage) {
          const created = await client.query<{ id: string; status: string }>(
            `INSERT INTO hr.selection_stages
               (tenant_id, application_id, stage_name, stage_type, stage_order,
                status, reviewer_id)
             VALUES ($1, $2, 'Filtro inicial', 'screening', 1, 'pending', $3)
             RETURNING id, status`,
            [actor.tenantId, applicationId, actor.userId],
          );
          screeningStage = created.rows[0]!;
        }
        if (screeningStage.status !== 'passed') {
          throw new AppError(
            'conflict',
            'Completa y aprueba el filtro inicial antes de agendar la entrevista.',
            409,
            {
              code: 'stage_required',
              stage_type: 'screening',
              stage_id: screeningStage.id,
              stage_status: screeningStage.status,
            },
          );
        }
      }

      const interviewStage = await ensureInterviewStage(
        client,
        actor.tenantId,
        applicationId,
        actor,
      );
      const result = await client.query<{ id: string }>(
        `INSERT INTO hr.selection_interviews
           (tenant_id, application_id, stage_id, interview_type, platform,
            meeting_url, meeting_code, meeting_password, location, scheduled_at,
            duration_minutes, interviewer_user_id, interviewer_employee_id,
            notes, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::timestamptz,$11,$12,$13,$14,$15)
         RETURNING id`,
        [
          actor.tenantId,
          applicationId,
          interviewStage.id,
          input.interview_type,
          input.platform,
          input.meeting_url ?? null,
          input.meeting_code ?? null,
          input.meeting_password ?? null,
          input.location ?? null,
          input.scheduled_at,
          input.duration_minutes,
          interviewerUserId ?? null,
          input.interviewer_employee_id ?? null,
          input.notes ?? null,
          actor.userId,
        ],
      );
      const interviewId = result.rows[0]!.id;

      if (['received', 'screening'].includes(application.status)) {
        await client.query(
          `UPDATE hr.applications
              SET status = 'interview'::app.application_status,
                  updated_at = now()
            WHERE id = $1 AND tenant_id = $2`,
          [applicationId, actor.tenantId],
        );
      }

      await client.query(
        `UPDATE hr.selection_stages
            SET scheduled_at = $3::timestamptz,
                notes = COALESCE(notes, $4),
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2 AND status = 'pending'`,
        [
          interviewStage.id,
          actor.tenantId,
          input.scheduled_at,
          `Entrevista agendada para ${input.scheduled_at}`,
        ],
      );

      return { id: interviewId };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

async function fetchInterview(
  client: PoolClient,
  tenantId: string,
  id: string,
): Promise<SelectionInterview> {
  const result = await client.query<SelectionInterview>(
    `SELECT ${INTERVIEW_SELECT}
       ${INTERVIEW_FROM}
      WHERE i.id = $1 AND i.tenant_id = $2 AND i.deleted_at IS NULL`,
    [id, tenantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError('not_found', 'Entrevista no encontrada', 404);
  }
  return row;
}

export async function updateSelectionInterview(
  pool: Pool,
  actor: InterviewActor,
  id: string,
  input: UpdateSelectionInterviewInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const current = await fetchInterview(client, actor.tenantId, id);
      await assertMembership(
        client,
        actor.tenantId,
        input.interviewer_user_id === undefined
          ? current.interviewer_user_id
          : input.interviewer_user_id,
      );
      await assertEmployee(
        client,
        actor.tenantId,
        input.interviewer_employee_id === undefined
          ? current.interviewer_employee_id
          : input.interviewer_employee_id,
      );
      const merged = {
        ...current,
        ...input,
      };
      validateMeetingContext(merged);

      await client.query(
        `UPDATE hr.selection_interviews
            SET interview_type = $3,
                platform = $4,
                meeting_url = $5,
                meeting_code = $6,
                meeting_password = $7,
                location = $8,
                scheduled_at = $9::timestamptz,
                duration_minutes = $10,
                interviewer_user_id = $11,
                interviewer_employee_id = $12,
                status = $13,
                candidate_confirmed = $14,
                score = $15,
                recommendation = $16,
                strengths = $17,
                concerns = $18,
                feedback = $19,
                notes = $20,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [
          id,
          actor.tenantId,
          merged.interview_type,
          merged.platform,
          merged.meeting_url,
          merged.meeting_code,
          merged.meeting_password,
          merged.location,
          merged.scheduled_at,
          merged.duration_minutes,
          merged.interviewer_user_id,
          merged.interviewer_employee_id,
          merged.status,
          merged.candidate_confirmed,
          merged.score,
          merged.recommendation,
          merged.strengths,
          merged.concerns,
          merged.feedback,
          merged.notes,
        ],
      );

      if (input.status !== undefined) {
        const stage = current.stage_id
          ? { id: current.stage_id }
          : await ensureInterviewStage(
              client,
              actor.tenantId,
              current.application_id,
              actor,
            );
        const hasEvaluation =
          merged.score !== null ||
          Boolean(merged.feedback?.trim()) ||
          Boolean(merged.notes?.trim());
        const stageStatus =
          merged.status === 'completed'
            ? hasEvaluation
              ? 'passed'
              : 'pending'
            : merged.status === 'no_show'
              ? 'failed'
              : 'pending';
        await client.query(
          `UPDATE hr.selection_stages
              SET status = $3,
                  score = COALESCE($4, score),
                  completed_at = CASE
                    WHEN $3 = 'pending' THEN completed_at
                    ELSE COALESCE(completed_at, now())
                  END,
                  notes = COALESCE($5, notes),
                  metadata = metadata || $6::jsonb,
                  reviewer_id = $7,
                  updated_at = now()
            WHERE id = $1 AND tenant_id = $2`,
          [
            stage.id,
            actor.tenantId,
            stageStatus,
            merged.score,
            merged.feedback?.trim() || merged.notes?.trim() || null,
            JSON.stringify({
              interview_id: id,
              interview_status: merged.status,
            }),
            actor.userId,
          ],
        );
      }

      return { id };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function deleteSelectionInterview(
  pool: Pool,
  actor: InterviewActor,
  id: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      const result = await client.query(
        `UPDATE hr.selection_interviews
            SET deleted_at = now(), updated_at = now()
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (result.rowCount === 0) {
        throw new AppError('not_found', 'Entrevista no encontrada', 404);
      }
      return { ok: true };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
