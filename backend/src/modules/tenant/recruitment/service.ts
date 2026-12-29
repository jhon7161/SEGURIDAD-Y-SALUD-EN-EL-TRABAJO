import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { assertTenantStoragePath } from '../../../lib/storage-path.js';
import type {
  CreateRequisitionInput,
  UpdateRequisitionInput,
  CreateVacancyInput,
  ApplyInput,
  DecisionInput,
  StageInput,
  UpdateStageInput,
  HireInput,
} from './schemas.js';

export interface RecruitmentActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

function ctx(client: PoolClient, actor: RecruitmentActor) {
  return setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

type CanonicalStageType =
  | 'screening'
  | 'interview'
  | 'tests'
  | 'references'
  | 'offer'
  | 'selected';

const STAGE_CONFIG: Record<
  CanonicalStageType,
  { name: string; order: number }
> = {
  screening: { name: 'Filtro inicial', order: 1 },
  interview: { name: 'Entrevista', order: 2 },
  tests: { name: 'Pruebas y evaluación', order: 3 },
  references: { name: 'Verificación de referencias', order: 4 },
  offer: { name: 'Propuesta / oferta', order: 5 },
  selected: { name: 'Selección', order: 6 },
};

async function ensureStage(
  client: PoolClient,
  tenantId: string,
  applicationId: string,
  stageType: CanonicalStageType,
): Promise<{ id: string; status: string }> {
  const existing = await client.query<{ id: string; status: string }>(
    `SELECT id, status
       FROM hr.selection_stages
      WHERE tenant_id = $1 AND application_id = $2 AND stage_type = $3
      ORDER BY stage_order, created_at
      LIMIT 1`,
    [tenantId, applicationId, stageType],
  );
  if (existing.rows[0]) return existing.rows[0];

  const config = STAGE_CONFIG[stageType];
  const created = await client.query<{ id: string; status: string }>(
    `INSERT INTO hr.selection_stages
       (tenant_id, application_id, stage_name, stage_type, stage_order, status)
     VALUES ($1, $2, $3, $4, $5, 'pending')
     RETURNING id, status`,
    [tenantId, applicationId, config.name, stageType, config.order],
  );
  return created.rows[0]!;
}

async function assertStagePassed(
  client: PoolClient,
  tenantId: string,
  applicationId: string,
  stageType: CanonicalStageType,
): Promise<void> {
  const stage = await ensureStage(client, tenantId, applicationId, stageType);
  if (stage.status === 'passed') return;

  const label = STAGE_CONFIG[stageType].name;
  throw new AppError(
    'conflict',
    stage.status === 'failed'
      ? `La etapa "${label}" no fue aprobada. Corrige el resultado antes de avanzar.`
      : `Completa y aprueba la etapa "${label}" antes de avanzar.`,
    409,
    {
      code: 'stage_required',
      stage_type: stageType,
      stage_id: stage.id,
      stage_status: stage.status,
    },
  );
}

function assertStagePassable(stage: {
  stage_type: string;
  status: string;
  score: number | null;
  completed_at: string | null;
  evidence_path: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
}): void {
  if (stage.status !== 'passed') return;
  const notes = stage.notes?.trim() ?? '';
  const metadata = stage.metadata ?? {};

  if (stage.stage_type === 'screening') {
    if (stage.score === null && !notes) {
      throw new AppError(
        'bad_request',
        'Para aprobar el filtro inicial registra un puntaje u observaciones.',
        400,
      );
    }
    return;
  }

  if (stage.stage_type === 'interview') {
    if (stage.score === null && !notes && !stage.evidence_path) {
      throw new AppError(
        'bad_request',
        'Para aprobar la entrevista registra el puntaje, las observaciones o la evidencia.',
        400,
      );
    }
    return;
  }

  if (stage.stage_type === 'tests') {
    const discId = metadata.disc_assessment_id;
    if (discId && metadata.disc_status !== 'reviewed') {
      throw new AppError(
        'bad_request',
        'La prueba DISC requiere la lectura del psicólogo antes de aprobar la etapa.',
        400,
      );
    }
    if (stage.score === null) {
      throw new AppError(
        'bad_request',
        'Para aprobar las pruebas registra un puntaje.',
        400,
      );
    }
    if (!stage.evidence_path && !discId && !notes) {
      throw new AppError(
        'bad_request',
        'Adjunta la evidencia o registra la lectura de la prueba antes de aprobarla.',
        400,
      );
    }
    return;
  }

  if (stage.stage_type === 'references') {
    const reference = String(metadata.reference_name ?? '').trim();
    if (!reference) {
      throw new AppError(
        'bad_request',
        'Para aprobar las referencias registra el nombre de la persona verificada.',
        400,
      );
    }
    return;
  }

  if (stage.stage_type === 'offer') {
    const salary = metadata.salary;
    const startDate = String(metadata.start_date ?? '').trim();
    if (
      (salary === null || salary === undefined || salary === '') &&
      !startDate &&
      !stage.evidence_path &&
      !notes
    ) {
      throw new AppError(
        'bad_request',
        'Para aprobar la propuesta registra salario, fecha de ingreso o evidencia.',
        400,
      );
    }
    return;
  }

  if (!notes && !stage.evidence_path) {
    throw new AppError(
      'bad_request',
      'Para aprobar esta etapa registra observaciones o evidencia.',
      400,
    );
  }
}

// ---------- Requisitions ----------
export async function listRequisitions(pool: Pool, actor: RecruitmentActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query(
        `SELECT r.id, r.title, r.status::text AS status,
                r.site_id, s.name AS site_name,
                r.area_id, a.name AS area_name,
                r.position_id, p.name AS position_name,
                r.positions_requested, r.need_type::text AS need_type,
                r.requested_date, r.salary_min, r.salary_max, r.created_at,
                COALESCE(n.required_count, 0) AS required_count,
                COALESCE(emp.current_count, 0) AS current_count,
                GREATEST(
                  COALESCE(n.required_count, 0) - COALESCE(emp.current_count, 0),
                  0
                ) AS deficit
           FROM hr.job_requisitions r
           JOIN core.sites s ON s.id = r.site_id
           LEFT JOIN core.areas a ON a.id = r.area_id
           LEFT JOIN core.positions p ON p.id = r.position_id
           LEFT JOIN core.area_position_needs n
             ON n.area_id = r.area_id AND n.position_id = r.position_id
            AND n.deleted_at IS NULL
           LEFT JOIN LATERAL (
             SELECT count(*)::int AS current_count
               FROM hr.employees e
              WHERE e.tenant_id = r.tenant_id
                AND e.area_id = r.area_id
                AND e.position_id = r.position_id
                AND e.deleted_at IS NULL
                AND e.employment_status = 'active'
           ) emp ON true
          WHERE r.tenant_id = $1 AND r.deleted_at IS NULL
          ORDER BY r.created_at DESC`,
        [actor.tenantId],
      );
      return { items: r.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function createRequisition(pool: Pool, actor: RecruitmentActor, input: CreateRequisitionInput) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const area = await client.query<{ id: string }>(
        `SELECT id FROM core.areas
          WHERE id = $1 AND tenant_id = $2 AND site_id = $3 AND deleted_at IS NULL`,
        [input.area_id, actor.tenantId, input.site_id],
      );
      if (area.rowCount === 0) {
        throw new AppError('bad_request', 'El área no pertenece a la sede indicada', 400);
      }
      const position = await client.query<{ id: string }>(
        `SELECT id FROM core.positions
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [input.position_id, actor.tenantId],
      );
      if (position.rowCount === 0) {
        throw new AppError('bad_request', 'El cargo no existe en la empresa', 400);
      }
      const r = await client.query<{ id: string }>(
        `INSERT INTO hr.job_requisitions
           (tenant_id, site_id, area_id, position_id, job_profile_id, title,
            description, positions_requested, need_type, requested_date,
            salary_min, salary_max, justification, requested_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::app.need_type,$10,$11,$12,$13,$14)
         RETURNING id`,
        [actor.tenantId, input.site_id, input.area_id, input.position_id,
         input.job_profile_id ?? null, input.title, input.description ?? null,
         input.positions_requested, input.need_type,
         input.requested_date ?? null, input.salary_min ?? null,
         input.salary_max ?? null, input.justification ?? null, actor.userId],
      );
      return { id: r.rows[0]!.id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function updateRequisition(pool: Pool, actor: RecruitmentActor, id: string, input: UpdateRequisitionInput) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const fields: string[] = [];
      const vals: unknown[] = [];
      let i = 1;
      if (input.title !== undefined) { fields.push(`title = $${i++}`); vals.push(input.title); }
      if (input.description !== undefined) { fields.push(`description = $${i++}`); vals.push(input.description); }
      if (input.salary_min !== undefined) { fields.push(`salary_min = $${i++}`); vals.push(input.salary_min); }
      if (input.salary_max !== undefined) { fields.push(`salary_max = $${i++}`); vals.push(input.salary_max); }
      if (input.justification !== undefined) { fields.push(`justification = $${i++}`); vals.push(input.justification); }
      if (fields.length === 0) throw new AppError('bad_request', 'Sin campos', 400);
      vals.push(id, actor.tenantId);
      const r = await client.query(
        `UPDATE hr.job_requisitions SET ${fields.join(', ')}, updated_at = now()
          WHERE id = $${i++} AND tenant_id = $${i} AND deleted_at IS NULL
          RETURNING id`,
        vals,
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Requisición no encontrada', 404);
      return { id: r.rows[0].id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63) || 'vacante';
}

export async function approveRequisition(pool: Pool, actor: RecruitmentActor, id: string, approve: boolean, _reason?: string | null) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const current = await client.query<{ status: string }>(
        `SELECT status::text AS status FROM hr.job_requisitions
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [id, actor.tenantId],
      );
      if (current.rowCount === 0) throw new AppError('not_found', 'Requisición no encontrada', 404);
      const currentStatus = current.rows[0]!.status;
      if (!['draft', 'pending_approval'].includes(currentStatus)) {
        throw new AppError('conflict', 'La requisición ya fue procesada', 409);
      }
      const status = approve ? 'approved' : 'rejected';
      const r = await client.query<{ id: string; title: string }>(
        `UPDATE hr.job_requisitions
            SET status = $1::app.requisition_status,
                approved_by = $2,
                approved_at = now(),
                updated_at = now()
          WHERE id = $3 AND tenant_id = $4 AND deleted_at IS NULL
          RETURNING id, title`,
        [status, actor.userId, id, actor.tenantId],
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Requisición no encontrada', 404);
      const req = r.rows[0]!;

      let vacancyId: string | null = null;
      if (approve) {
        // Generar slug único
        let slug = slugify(req.title);
        const exists = await client.query<{ n: string }>(
          `SELECT count(*)::text AS n FROM hr.vacancies WHERE tenant_id = $1 AND slug = $2`,
          [actor.tenantId, slug],
        );
        if (Number(exists.rows[0]?.n ?? 0) > 0) {
          slug = `${slug}-${Date.now().toString(36)}`;
        }
        const v = await client.query<{ id: string }>(
          `INSERT INTO hr.vacancies (tenant_id, requisition_id, slug, title, status, created_by)
           VALUES ($1,$2,$3,$4,'draft',$5)
           RETURNING id`,
          [actor.tenantId, id, slug, req.title, actor.userId],
        );
        vacancyId = v.rows[0]!.id;
      }
      return { id: req.id, status, vacancy_id: vacancyId };
    });
  } catch (e) { throw mapPostgresError(e); }
}

// ---------- Vacancies ----------
export async function listVacancies(pool: Pool, actor: RecruitmentActor) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query(
        `SELECT id, slug, title, status::text AS status, published_at, closes_at
           FROM hr.vacancies
          WHERE tenant_id = $1 AND deleted_at IS NULL
          ORDER BY created_at DESC`,
        [actor.tenantId],
      );
      return { items: r.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function createVacancy(pool: Pool, actor: RecruitmentActor, input: CreateVacancyInput) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query<{ id: string }>(
        `INSERT INTO hr.vacancies
           (tenant_id, requisition_id, slug, title, description, requirements, benefits, closes_at, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING id`,
        [actor.tenantId, input.requisition_id ?? null, input.slug, input.title,
         input.description ?? null, input.requirements ?? null, input.benefits ?? null,
         input.closes_at ?? null, actor.userId],
      );
      return { id: r.rows[0]!.id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function publishVacancy(pool: Pool, actor: RecruitmentActor, id: string, publish: boolean) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const status = publish ? 'published' : 'draft';
      const r = await client.query(
        `UPDATE hr.vacancies
            SET status = $1::app.vacancy_status,
                published_at = CASE WHEN $1 = 'published' THEN now() ELSE published_at END,
                updated_at = now()
          WHERE id = $2 AND tenant_id = $3 AND deleted_at IS NULL
          RETURNING id`,
        [status, id, actor.tenantId],
      );
      if (r.rowCount === 0) throw new AppError('not_found', 'Vacante no encontrada', 404);
      return { id: r.rows[0].id, status };
    });
  } catch (e) { throw mapPostgresError(e); }
}

// ---------- Public vacancies ----------
export async function listPublicVacancies(pool: Pool, slug: string) {
  const r = await pool.query(
    `SELECT * FROM public.vacancies WHERE tenant_slug = $1`,
    [slug],
  );
  return { items: r.rows };
}

// ---------- Candidates & Applications ----------
export async function listApplications(pool: Pool, actor: RecruitmentActor, vacancyId?: string) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query(
        `SELECT a.id, a.status::text AS status, a.applied_at,
                c.full_name, c.email, c.phone, a.vacancy_id,
                c.document_type::text AS document_type, c.document_number,
                c.first_name, c.last_name,
                tn.display_name AS company_name,
                v.title AS vacancy_title,
                rq.site_id, s.name AS site_name,
                rq.area_id, ar.name AS area_name,
                rq.position_id, p.name AS position_name,
                p.risk_level::text AS position_risk_level,
                (
                  SELECT count(*)::int
                    FROM sst.risk_assessments ra
                   WHERE ra.tenant_id = a.tenant_id
                     AND ra.position_id = rq.position_id
                     AND ra.deleted_at IS NULL
                     AND ra.status IN ('activo', 'revisado')
                ) AS position_risk_count,
                rq.job_profile_id, jp.name AS job_profile_name,
                ni.scheduled_at::text AS next_interview_at,
                ni.platform AS next_interview_platform,
                ni.meeting_url AS next_interview_url,
                ni.status AS next_interview_status,
                coalesce(cr.references, '[]'::jsonb) AS references
           FROM hr.applications a
           JOIN hr.candidates c ON c.id = a.candidate_id
           JOIN hr.vacancies v ON v.id = a.vacancy_id
           JOIN core.tenants tn ON tn.id = a.tenant_id
           LEFT JOIN hr.job_requisitions rq ON rq.id = v.requisition_id
           LEFT JOIN core.sites s ON s.id = rq.site_id
           LEFT JOIN core.areas ar ON ar.id = rq.area_id AND ar.deleted_at IS NULL
           LEFT JOIN core.positions p ON p.id = rq.position_id AND p.deleted_at IS NULL
           LEFT JOIN hr.job_profiles jp ON jp.id = rq.job_profile_id AND jp.deleted_at IS NULL
           LEFT JOIN LATERAL (
             SELECT i.scheduled_at, i.platform, i.meeting_url, i.status
               FROM hr.selection_interviews i
              WHERE i.application_id = a.id
                AND i.tenant_id = a.tenant_id
                AND i.deleted_at IS NULL
                AND i.status = 'scheduled'
              ORDER BY i.scheduled_at ASC
              LIMIT 1
           ) ni ON true
           LEFT JOIN LATERAL (
             SELECT jsonb_agg(
                      jsonb_build_object(
                        'id', r.id,
                        'name', r.name,
                        'company', r.company,
                        'phone', r.phone,
                        'relationship', r.relationship
                      ) ORDER BY r.sort_order
                    ) AS references
               FROM hr.candidate_references r
              WHERE r.application_id = a.id
                AND r.tenant_id = a.tenant_id
           ) cr ON true
          WHERE a.tenant_id = $1 ${vacancyId ? 'AND a.vacancy_id = $2' : ''}
            AND a.deleted_at IS NULL
            AND a.status NOT IN ('rejected','hired')
          ORDER BY a.applied_at DESC`,
        vacancyId ? [actor.tenantId, vacancyId] : [actor.tenantId],
      );
      return { items: r.rows };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function applyToVacancy(pool: Pool, slug: string, vacancySlug: string, input: ApplyInput) {
  try {
    const fullName =
      input.full_name?.trim() ||
      `${input.first_name} ${input.last_name}`.trim();
    return await withTransaction(pool, async (client) => {
      const r = await client.query<{ apply_to_vacancy: string }>(
        `SELECT app.apply_to_vacancy($1,$2,$3,$4,$5,$6,$7::app.document_type,$8,$9,$10) AS apply_to_vacancy`,
        [
          slug,
          vacancySlug,
          fullName,
          input.email,
          input.phone ?? null,
          input.resume_path ?? null,
          input.document_type,
          input.document_number,
          input.first_name,
          input.last_name,
        ],
      );
      const applicationId = r.rows[0]!.apply_to_vacancy;
      if (input.references?.length) {
        await client.query(
          `SELECT app.add_application_references($1, $2::jsonb)`,
          [applicationId, JSON.stringify(input.references)],
        );
      }
      return { id: applicationId };
    });
  } catch (e) {
    const msg = (e as { message?: string })?.message ?? '';
    if (msg.includes('tenant_not_found')) throw new AppError('not_found', 'Empresa no encontrada', 404);
    if (msg.includes('vacancy_not_found')) throw new AppError('not_found', 'Vacante no encontrada', 404);
    if (msg.includes('duplicate_application') || (e as { code?: string })?.code === '23505') {
      throw new AppError('conflict', 'Ya te postulaste a esta vacante', 409);
    }
    throw mapPostgresError(e);
  }
}

// ---------- Selection ----------
export async function addStage(pool: Pool, actor: RecruitmentActor, applicationId: string, input: StageInput) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const app = await client.query<{ id: string }>(
        `SELECT id FROM hr.applications WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [applicationId, actor.tenantId],
      );
      if (app.rowCount === 0) throw new AppError('not_found', 'Postulación no encontrada', 404);
      if (input.evidence_path) {
        assertTenantStoragePath(
          actor.tenantId,
          input.evidence_path,
          `${actor.tenantId}/recruitment/${applicationId}/`,
        );
      }
      const stageType = input.stage_type ?? 'other';
      const status = input.status ?? 'pending';
      const completedAt =
        status === 'passed' && !input.completed_at
          ? new Date().toISOString()
          : (input.completed_at ?? null);
      assertStagePassable({
        stage_type: stageType,
        status,
        score: input.score ?? null,
        completed_at: completedAt,
        evidence_path: input.evidence_path ?? null,
        notes: input.notes ?? null,
        metadata: input.metadata ?? {},
      });
      const r = await client.query<{ id: string }>(
        `INSERT INTO hr.selection_stages
           (tenant_id, application_id, stage_name, stage_type, stage_order,
            status, score, scheduled_at, completed_at, evidence_path,
            evidence_name, notes, metadata, reviewer_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8::timestamptz,$9::timestamptz,
                 $10,$11,$12,$13::jsonb,$14)
         RETURNING id`,
        [
          actor.tenantId,
          applicationId,
          input.stage_name,
          stageType,
          input.stage_order ?? 0,
          status,
          input.score ?? null,
          input.scheduled_at ?? null,
          completedAt,
          input.evidence_path ?? null,
          input.evidence_name ?? null,
          input.notes ?? null,
          JSON.stringify(input.metadata ?? {}),
          actor.userId,
        ],
      );
      return { id: r.rows[0]!.id };
    });
  } catch (e) { throw mapPostgresError(e); }
}

export async function listApplicationStages(
  pool: Pool,
  actor: RecruitmentActor,
  applicationId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const application = await client.query(
        `SELECT 1 FROM hr.applications
          WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [applicationId, actor.tenantId],
      );
      if (application.rowCount === 0) {
        throw new AppError('not_found', 'Postulación no encontrada', 404);
      }
      const result = await client.query(
        `SELECT s.id, s.stage_name, s.stage_type, s.stage_order,
                s.status, s.score::float8, s.scheduled_at::text,
                s.completed_at::text, s.evidence_path, s.evidence_name,
                s.notes, s.metadata, s.reviewer_id,
                coalesce(m.full_name, m.email) AS reviewer_name,
                s.created_at::text, s.updated_at::text
           FROM hr.selection_stages s
           LEFT JOIN core.memberships m
             ON m.user_id = s.reviewer_id AND m.tenant_id = s.tenant_id
          WHERE s.tenant_id = $1 AND s.application_id = $2
          ORDER BY s.stage_order, s.created_at`,
        [actor.tenantId, applicationId],
      );
      return { items: result.rows };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function updateStage(
  pool: Pool,
  actor: RecruitmentActor,
  stageId: string,
  input: UpdateStageInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const current = await client.query<{
        id: string;
        application_id: string;
        stage_name: string;
        stage_type: string;
        stage_order: number;
        status: string;
        score: number | null;
        scheduled_at: string | null;
        completed_at: string | null;
        evidence_path: string | null;
        evidence_name: string | null;
        notes: string | null;
        metadata: Record<string, unknown>;
      }>(
        `SELECT id, application_id, stage_name, stage_type, stage_order, status,
                score::float8, scheduled_at::text, completed_at::text,
                evidence_path, evidence_name, notes, metadata
           FROM hr.selection_stages
          WHERE id = $1 AND tenant_id = $2`,
        [stageId, actor.tenantId],
      );
      const row = current.rows[0];
      if (!row) {
        throw new AppError('not_found', 'Etapa no encontrada', 404);
      }
      if (input.evidence_path) {
        assertTenantStoragePath(
          actor.tenantId,
          input.evidence_path,
          `${actor.tenantId}/recruitment/${row.application_id}/`,
        );
      }
      const merged = { ...row, ...input };
      const completedAt =
        merged.status === 'passed' && !merged.completed_at
          ? new Date().toISOString()
          : merged.completed_at;
      const metadata = {
        ...(row.metadata ?? {}),
        ...(input.metadata ?? {}),
      };
      assertStagePassable({
        stage_type: merged.stage_type,
        status: merged.status,
        score: merged.score,
        completed_at: completedAt,
        evidence_path: merged.evidence_path,
        notes: merged.notes,
        metadata,
      });
      await client.query(
        `UPDATE hr.selection_stages
            SET stage_name = $3,
                stage_type = $4,
                stage_order = $5,
                status = $6,
                score = $7,
                scheduled_at = $8::timestamptz,
                completed_at = $9::timestamptz,
                evidence_path = $10,
                evidence_name = $11,
                notes = $12,
                metadata = metadata || $13::jsonb,
                reviewer_id = $14,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [
          stageId,
          actor.tenantId,
          merged.stage_name,
          merged.stage_type,
          merged.stage_order,
          merged.status,
          merged.score,
          merged.scheduled_at,
          completedAt,
          merged.evidence_path,
          merged.evidence_name,
          merged.notes,
          JSON.stringify(metadata),
          actor.userId,
        ],
      );
      return { id: stageId };
    });
  } catch (e) {
    throw mapPostgresError(e);
  }
}

export async function decide(pool: Pool, actor: RecruitmentActor, applicationId: string, input: DecisionInput) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const current = await client.query<{ status: string }>(
        `SELECT status::text AS status FROM hr.applications WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
        [applicationId, actor.tenantId],
      );
      if (current.rowCount === 0) throw new AppError('not_found', 'Postulación no encontrada', 404);
      const currentStatus = current.rows[0]!.status;

      if (['rejected', 'hired'].includes(currentStatus)) {
        throw new AppError('conflict', 'La postulación ya está cerrada', 409);
      }
      if (input.decision === 'advance' && currentStatus === 'selected') {
        throw new AppError('conflict', 'El candidato ya está seleccionado; debe contratarse', 409);
      }

      let newStatus: string;
      if (input.decision === 'reject') {
        newStatus = 'rejected';
      } else {
        switch (currentStatus) {
          case 'received':
            newStatus = 'screening';
            await ensureStage(client, actor.tenantId, applicationId, 'screening');
            break;
          case 'screening':
            await assertStagePassed(
              client,
              actor.tenantId,
              applicationId,
              'screening',
            );
            newStatus = 'interview';
            await ensureStage(client, actor.tenantId, applicationId, 'interview');
            break;
          case 'interview':
            await assertStagePassed(
              client,
              actor.tenantId,
              applicationId,
              'interview',
            );
            newStatus = 'tests';
            await ensureStage(client, actor.tenantId, applicationId, 'tests');
            break;
          case 'tests':
            await assertStagePassed(
              client,
              actor.tenantId,
              applicationId,
              'tests',
            );
            newStatus = 'references';
            await ensureStage(
              client,
              actor.tenantId,
              applicationId,
              'references',
            );
            await ensureStage(client, actor.tenantId, applicationId, 'offer');
            break;
          case 'references':
            await assertStagePassed(
              client,
              actor.tenantId,
              applicationId,
              'references',
            );
            await assertStagePassed(
              client,
              actor.tenantId,
              applicationId,
              'offer',
            );
            newStatus = 'selected';
            break;
          default:
            throw new AppError(
              'conflict',
              'La postulación no tiene una transición de avance disponible',
              409,
            );
        }
      }

      await client.query(
        `INSERT INTO hr.selection_decisions (tenant_id, application_id, decision, reason, decided_by)
         VALUES ($1,$2,$3::app.selection_decision_type,$4,$5)`,
        [actor.tenantId, applicationId, input.decision, input.reason ?? null, actor.userId],
      );

      await client.query(
        `UPDATE hr.applications SET status = $1::app.application_status, updated_at = now()
          WHERE id = $2 AND tenant_id = $3`,
        [newStatus, applicationId, actor.tenantId],
      );

      if (input.decision === 'reject') {
        await client.query(
          `INSERT INTO hr.selection_stages
             (tenant_id, application_id, stage_name, stage_type, stage_order,
              status, notes, reviewer_id, decided_at, completed_at)
           VALUES ($1,$2,'Rechazo','other',99,'failed',$3,$4,now(),now())`,
          [actor.tenantId, applicationId, input.reason ?? null, actor.userId],
        );
      } else if (newStatus === 'selected') {
        const selected = await ensureStage(
          client,
          actor.tenantId,
          applicationId,
          'selected',
        );
        await client.query(
          `UPDATE hr.selection_stages
              SET status = 'passed',
                  completed_at = COALESCE(completed_at, now()),
                  decided_at = COALESCE(decided_at, now()),
                  reviewer_id = $3,
                  updated_at = now()
            WHERE id = $1 AND tenant_id = $2`,
          [selected.id, actor.tenantId, actor.userId],
        );
      }

      return { ok: true, status: newStatus };
    });
  } catch (e) { throw mapPostgresError(e); }
}

// ---------- Resume ----------
export async function getApplicationResumePath(
  pool: Pool,
  actor: RecruitmentActor,
  applicationId: string,
): Promise<string | null> {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const r = await client.query<{ resume_path: string | null }>(
        `SELECT c.resume_path
           FROM hr.applications a
           JOIN hr.candidates c ON c.id = a.candidate_id
          WHERE a.id = $1 AND a.tenant_id = $2 AND a.deleted_at IS NULL`,
        [applicationId, actor.tenantId],
      );
      return r.rows[0]?.resume_path ?? null;
    });
  } catch (e) { throw mapPostgresError(e); }
}

// ---------- Hiring ----------
export async function hire(
  pool: Pool,
  actor: RecruitmentActor,
  applicationId: string,
  input: HireInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const app = await client.query<{
        candidate_id: string;
        status: string;
        document_type: string | null;
        document_number: string | null;
      }>(
        `SELECT a.candidate_id, a.status::text AS status,
                c.document_type::text AS document_type, c.document_number
           FROM hr.applications a
           JOIN hr.candidates c ON c.id = a.candidate_id AND c.tenant_id = a.tenant_id
          WHERE a.id = $1 AND a.tenant_id = $2
            AND a.deleted_at IS NULL AND c.deleted_at IS NULL
          FOR UPDATE OF a`,
        [applicationId, actor.tenantId],
      );
      if (app.rowCount === 0) throw new AppError('not_found', 'Postulación no encontrada', 404);
      if (app.rows[0]!.status !== 'selected') {
        throw new AppError('conflict', 'Solo se puede contratar un candidato seleccionado', 409);
      }
      if (input.contract_type === 'indefinido' && input.end_date) {
        throw new AppError(
          'bad_request',
          'Un contrato a término indefinido no puede tener fecha de terminación',
          400,
        );
      }
      if (input.contract_type !== 'indefinido' && !input.end_date) {
        throw new AppError(
          'bad_request',
          'Este tipo de contrato exige fecha de terminación',
          400,
        );
      }
      if (input.end_date && input.end_date < input.start_date) {
        throw new AppError(
          'bad_request',
          'La fecha de terminación no puede ser anterior a la fecha de inicio',
          400,
        );
      }

      const candidate = app.rows[0]!;
      const checkIdentity = (person: { document_type: string; document_number: string }) => {
        if (!candidate.document_type || !candidate.document_number?.trim()) {
          throw new AppError('conflict', 'Completa la identificación del candidato antes de contratar.', 409);
        }
        if (candidate.document_type !== person.document_type ||
            candidate.document_number.trim() !== person.document_number?.trim()) {
          throw new AppError('conflict', 'El documento del colaborador no coincide con la postulación seleccionada.', 409);
        }
      };

      let employeeId = input.employee_id ?? null;
      let siteId: string;

      if (employeeId) {
        const employee = await client.query<{
          site_id: string;
          document_type: string;
          document_number: string;
          employment_status: string;
        }>(
          `SELECT site_id, document_type::text AS document_type, document_number,
                  employment_status::text AS employment_status
             FROM hr.employees
            WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
            FOR UPDATE`,
          [employeeId, actor.tenantId],
        );
        const current = employee.rows[0];
        if (!current) throw new AppError('not_found', 'Colaborador no encontrado', 404);
        checkIdentity(current);
        if (current.employment_status === 'terminated') {
          throw new AppError('conflict', 'El colaborador está desvinculado. Utiliza el proceso de reingreso.', 409);
        }
        siteId = current.site_id;
      } else {
        const emp = { ...input.employee! };
        checkIdentity(emp);
        const site = await client.query<{ id: string }>(
          `SELECT id FROM core.sites WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL AND status = 'active'`,
          [emp.site_id, actor.tenantId],
        );
        if (site.rowCount === 0) throw new AppError('bad_request', 'La sede no existe o está inactiva', 400);

        if (emp.area_id) {
          const area = await client.query<{ id: string }>(
            `SELECT id FROM core.areas WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL
                AND status = 'active' AND (site_id IS NULL OR site_id = $3)`,
            [emp.area_id, actor.tenantId, emp.site_id],
          );
          if (area.rowCount === 0) throw new AppError('bad_request', 'El área no está activa o no pertenece a la sede seleccionada', 400);
        }
        if (emp.position_id) {
          const pos = await client.query<{
            id: string;
            job_profile_id: string | null;
          }>(
            `SELECT p.id, jp.id AS job_profile_id
               FROM core.positions p
               LEFT JOIN hr.job_profiles jp
                 ON jp.position_id = p.id
                AND jp.tenant_id = p.tenant_id
                AND jp.deleted_at IS NULL AND jp.is_active
              WHERE p.id = $1
                AND p.tenant_id = $2
                AND p.deleted_at IS NULL AND p.status = 'active'
              ORDER BY jp.updated_at DESC, jp.id
              LIMIT 1`,
            [emp.position_id, actor.tenantId],
          );
          if (pos.rowCount === 0) throw new AppError('bad_request', 'El cargo no existe o está inactivo', 400);
          const positionProfile = pos.rows[0]!.job_profile_id;
          if (!emp.job_profile_id && positionProfile) {
            emp.job_profile_id = positionProfile;
          }
        }
        if (emp.job_profile_id) {
          const profile = await client.query<{ id: string }>(
            `SELECT id FROM hr.job_profiles WHERE id = $1 AND tenant_id = $2
                AND deleted_at IS NULL AND is_active
                AND ($3::uuid IS NULL OR position_id = $3)`,
            [emp.job_profile_id, actor.tenantId, emp.position_id ?? null],
          );
          if (profile.rowCount === 0) throw new AppError('bad_request', 'El perfil no está activo o no corresponde al cargo', 400);
        }

        const duplicate = await client.query<{ id: string }>(
          `SELECT id FROM hr.employees
            WHERE tenant_id = $1 AND document_type = $2::app.document_type
              AND document_number = $3 AND deleted_at IS NULL`,
          [actor.tenantId, emp.document_type, emp.document_number],
        );
        if (duplicate.rowCount && duplicate.rowCount > 0) {
          throw new AppError('conflict', 'Ya existe un colaborador con ese documento', 409);
        }

        const created = await client.query<{ id: string }>(
          `INSERT INTO hr.employees
             (tenant_id, site_id, area_id, position_id, job_profile_id,
              document_type, document_number, first_name, last_name, email,
              phone, hire_date, employment_status, created_by, updated_by)
           VALUES ($1,$2,$3,$4,$5,$6::app.document_type,$7,$8,$9,$10,$11,
                   COALESCE($12::date, current_date),'active',$13,$13)
           RETURNING id`,
          [actor.tenantId, emp.site_id, emp.area_id ?? null, emp.position_id ?? null,
           emp.job_profile_id ?? null, emp.document_type, emp.document_number,
           emp.first_name, emp.last_name ?? null, emp.email ?? null,
           emp.phone ?? null, emp.hire_date ?? input.start_date, actor.userId],
        );
        employeeId = created.rows[0]!.id;
        siteId = emp.site_id;
      }

      assertTenantStoragePath(actor.tenantId, input.contract_file_path);

      const contract = await client.query<{ id: string }>(
        `INSERT INTO hr.contracts
           (tenant_id, employee_id, site_id, contract_number, contract_type,
            start_date, end_date, base_salary_cop, salary_period, work_mode,
            status, signed_at, document_path, created_by, updated_by)
         VALUES ($1,$2,$3,$4,$5::app.contract_type,$6,$7,$8,'monthly','onsite','active',now(),$9,$10,$10)
         RETURNING id`,
        [actor.tenantId, employeeId, siteId,
         `CT-${Date.now().toString(36)}`, input.contract_type,
         input.start_date, input.end_date ?? null, input.salary ?? null,
         input.contract_file_path, actor.userId],
      );
      const contractId = contract.rows[0]!.id;

      // Cronómetro del contrato firmado. Si es a término fijo vence en end_date;
      // si es indefinido queda sin vencimiento.
      await client.query(
        `INSERT INTO hr.document_compliance
           (tenant_id, employee_id, contract_id, document_type, title, file_path,
            issued_at, expires_at, last_uploaded_at, created_by)
         VALUES ($1,$2,$3,'contract','Contrato firmado',$4,$5::date,$6::date,now(),$7)`,
        [actor.tenantId, employeeId, contractId, input.contract_file_path,
         input.start_date, input.end_date ?? null, actor.userId],
      );

      // Documentos obligatorios de vinculación por área.
      await client.query(
        `INSERT INTO hr.document_compliance
           (tenant_id, employee_id, document_type, responsible_area, is_required, title, created_by)
         VALUES
           ($1,$2,'arl','sst',true,'Afiliación ARL',$3),
           ($1,$2,'eps','th',true,'Afiliación EPS',$3),
           ($1,$2,'pension','th',true,'Afiliación fondo de pensión',$3),
           ($1,$2,'compensation_fund','th',true,'Afiliación caja de compensación',$3),
           ($1,$2,'induction','th',true,'Inducción de áreas',$3),
           ($1,$2,'certificate','th',true,'Certificado de vinculación',$3)`,
        [actor.tenantId, employeeId, actor.userId],
      );

      await client.query(
        `INSERT INTO hr.employee_lifecycle_events
           (tenant_id, employee_id, event_type, event_date, contract_id,
            site_id, area_id, position_id, job_profile_id, base_salary_cop,
            reason, created_by)
         SELECT tenant_id, id, 'hire', $3::date, $4, site_id, area_id,
                position_id, job_profile_id, $5, 'Contratación', $6
           FROM hr.employees
          WHERE id = $2 AND tenant_id = $1`,
        [
          actor.tenantId,
          employeeId,
          input.start_date,
          contractId,
          input.salary ?? null,
          actor.userId,
        ],
      );

      await client.query(
        `UPDATE hr.applications SET status = 'hired', updated_at = now() WHERE id = $1 AND tenant_id = $2`,
        [applicationId, actor.tenantId],
      );
      await client.query(
        `UPDATE hr.selection_disc_assessments
            SET employee_id = $1, updated_at = now()
          WHERE tenant_id = $2 AND application_id = $3`,
        [employeeId, actor.tenantId, applicationId],
      );
      // Conserva el EMO de ingreso que se programó durante la selección y lo
      // vincula a la ficha del colaborador recién creada. El candidate_id se
      // mantiene para trazabilidad del proceso.
      await client.query(
        `SELECT app.link_candidate_exams_to_employee($1, $2, $3)`,
        [actor.tenantId, app.rows[0]!.candidate_id, employeeId],
      );
      await client.query(
        `INSERT INTO hr.selection_decisions (tenant_id, application_id, decision, reason, decided_by)
         VALUES ($1,$2,'hire','Contratación y vinculación',$3)`,
        [actor.tenantId, applicationId, actor.userId],
      );
      await client.query('SELECT app.refresh_compliance_statuses($1)', [actor.tenantId]);

      return { ok: true, employee_id: employeeId, contract_id: contract.rows[0]!.id };
    });
  } catch (e) { throw mapPostgresError(e); }
}
