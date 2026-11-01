import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type { RecruitmentActor } from './service.js';
import {
  DISC_DIMENSIONS,
  DISC_QUESTIONS,
  DiscValidationError,
  scoreDiscAnswers,
  type DiscAnswer,
} from './disc-instrument.js';

export interface DiscAssessment {
  id: string;
  application_id: string;
  stage_id: string | null;
  answers: DiscAnswer[];
  scores: Record<string, unknown>;
  profile_code: string;
  profile_name: string;
  status: 'completed' | 'reviewed';
  interpretation: string | null;
  strengths: string | null;
  risks: string | null;
  recommendation: 'advance' | 'hold' | 'reject' | null;
  score: number | null;
  interpreted_by: string | null;
  interpreted_by_name: string | null;
  interpreted_at: string | null;
  completed_at: string;
  created_at: string;
  updated_at: string;
}

function ctx(client: PoolClient, actor: RecruitmentActor) {
  return setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function assertApplication(
  client: PoolClient,
  tenantId: string,
  applicationId: string,
): Promise<void> {
  const result = await client.query(
    `SELECT 1 FROM hr.applications
      WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
    [applicationId, tenantId],
  );
  if (result.rowCount === 0) {
    throw new AppError('not_found', 'Postulación no encontrada', 404);
  }
}

async function ensureTestsStage(
  client: PoolClient,
  actor: RecruitmentActor,
  applicationId: string,
): Promise<string> {
  const existing = await client.query<{ id: string }>(
    `SELECT id
       FROM hr.selection_stages
      WHERE tenant_id = $1 AND application_id = $2 AND stage_type = 'tests'
      ORDER BY stage_order, created_at
      LIMIT 1`,
    [actor.tenantId, applicationId],
  );
  if (existing.rows[0]) return existing.rows[0].id;

  const created = await client.query<{ id: string }>(
    `INSERT INTO hr.selection_stages
       (tenant_id, application_id, stage_name, stage_type, stage_order, status,
        notes, reviewer_id)
     VALUES ($1, $2, 'Pruebas y evaluación', 'tests', 3, 'pending',
             'Creada automáticamente para la prueba DISC.', $3)
     RETURNING id`,
    [actor.tenantId, applicationId, actor.userId],
  );
  return created.rows[0]!.id;
}

const ASSESSMENT_SELECT = `d.id, d.application_id, d.stage_id, d.answers,
  d.scores, d.profile_code, d.profile_name, d.status, d.interpretation,
  d.strengths, d.risks, d.recommendation, d.score::float8,
  d.interpreted_by, coalesce(m.full_name, m.email) AS interpreted_by_name,
  d.interpreted_at::text, d.completed_at::text,
  d.created_at::text, d.updated_at::text`;

const ASSESSMENT_FROM = `FROM hr.selection_disc_assessments d
  LEFT JOIN core.memberships m
    ON m.user_id = d.interpreted_by AND m.tenant_id = d.tenant_id`;

export async function getDiscAssessment(
  pool: Pool,
  actor: RecruitmentActor,
  applicationId: string,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertApplication(client, actor.tenantId, applicationId);
      const result = await client.query<DiscAssessment>(
        `SELECT ${ASSESSMENT_SELECT} ${ASSESSMENT_FROM}
          WHERE d.tenant_id = $1 AND d.application_id = $2`,
        [actor.tenantId, applicationId],
      );
      return {
        questions: DISC_QUESTIONS,
        dimensions: DISC_DIMENSIONS,
        assessment: result.rows[0] ?? null,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function submitDiscAssessment(
  pool: Pool,
  actor: RecruitmentActor,
  applicationId: string,
  answers: DiscAnswer[],
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertApplication(client, actor.tenantId, applicationId);

      let scored;
      try {
        scored = scoreDiscAnswers(answers);
      } catch (error) {
        if (error instanceof DiscValidationError) {
          throw new AppError('bad_request', error.message, 400);
        }
        throw error;
      }

      const current = await client.query<{ status: string }>(
        `SELECT status FROM hr.selection_disc_assessments
          WHERE tenant_id = $1 AND application_id = $2`,
        [actor.tenantId, applicationId],
      );
      if (current.rows[0]?.status === 'reviewed') {
        throw new AppError(
          'conflict',
          'La prueba DISC ya tiene lectura psicológica y no puede reemplazarse.',
          409,
        );
      }

      const stageId = await ensureTestsStage(client, actor, applicationId);
      const result = await client.query<DiscAssessment>(
        `INSERT INTO hr.selection_disc_assessments
           (tenant_id, application_id, stage_id, answers, scores,
            profile_code, profile_name, status, score, completed_at, created_by)
         VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7,'completed',$8,now(),$9)
         ON CONFLICT (application_id) DO UPDATE
           SET stage_id = EXCLUDED.stage_id,
               answers = EXCLUDED.answers,
               scores = EXCLUDED.scores,
               profile_code = EXCLUDED.profile_code,
               profile_name = EXCLUDED.profile_name,
               status = 'completed',
               interpretation = NULL,
               strengths = NULL,
               risks = NULL,
               recommendation = NULL,
               score = EXCLUDED.score,
               interpreted_by = NULL,
               interpreted_at = NULL,
               completed_at = now(),
               updated_at = now()
         RETURNING id, application_id, stage_id, answers, scores,
                   profile_code, profile_name, status, interpretation,
                   strengths, risks, recommendation, score::float8,
                   interpreted_by, interpreted_at::text,
                   completed_at::text, created_at::text, updated_at::text`,
        [
          actor.tenantId,
          applicationId,
          stageId,
          JSON.stringify(answers),
          JSON.stringify({
            raw: scored.raw,
            percentages: scored.percentages,
          }),
          scored.profile_code,
          scored.profile_name,
          scored.score,
          actor.userId,
        ],
      );

      await client.query(
        `UPDATE hr.selection_disc_assessments d
            SET candidate_id = a.candidate_id
           FROM hr.applications a
          WHERE d.id = $1
            AND a.id = d.application_id
            AND d.candidate_id IS NULL`,
        [result.rows[0]!.id],
      );

      await client.query(
        `UPDATE hr.selection_stages
            SET metadata = metadata || $3::jsonb,
                reviewer_id = $4,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [
          stageId,
          actor.tenantId,
          JSON.stringify({
            disc_assessment_id: result.rows[0]!.id,
            disc_profile_code: scored.profile_code,
            disc_profile_name: scored.profile_name,
            disc_status: 'completed',
            disc_score: scored.score,
          }),
          actor.userId,
        ],
      );

      return result.rows[0]!;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function interpretDiscAssessment(
  pool: Pool,
  actor: RecruitmentActor,
  applicationId: string,
  input: {
    interpretation: string;
    strengths?: string | null;
    risks?: string | null;
    recommendation: 'advance' | 'hold' | 'reject';
    score?: number | null;
  },
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertApplication(client, actor.tenantId, applicationId);

      const current = await client.query<{
        id: string;
        stage_id: string | null;
        score: number | null;
        profile_code: string;
        profile_name: string;
      }>(
        `SELECT id, stage_id, score::float8, profile_code, profile_name
           FROM hr.selection_disc_assessments
          WHERE tenant_id = $1 AND application_id = $2`,
        [actor.tenantId, applicationId],
      );
      const assessment = current.rows[0];
      if (!assessment) {
        throw new AppError(
          'not_found',
          'Primero registra los resultados de la prueba DISC.',
          404,
        );
      }

      const stageId =
        assessment.stage_id ??
        (await ensureTestsStage(client, actor, applicationId));
      const finalScore = input.score ?? assessment.score ?? 0;
      const stageStatus =
        input.recommendation === 'advance'
          ? 'passed'
          : input.recommendation === 'reject'
            ? 'failed'
            : 'pending';

      await client.query<DiscAssessment>(
        `UPDATE hr.selection_disc_assessments
            SET status = 'reviewed',
                stage_id = $9,
                interpretation = $3,
                strengths = $4,
                risks = $5,
                recommendation = $6,
                score = $7,
                interpreted_by = $8,
                interpreted_at = now(),
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2
          RETURNING id, application_id, stage_id, answers, scores,
                    profile_code, profile_name, status, interpretation,
                    strengths, risks, recommendation, score::float8,
                    interpreted_by, interpreted_at::text,
                    completed_at::text, created_at::text, updated_at::text`,
        [
          assessment.id,
          actor.tenantId,
          input.interpretation,
          input.strengths ?? null,
          input.risks ?? null,
          input.recommendation,
          finalScore,
          actor.userId,
          stageId,
        ],
      );

      await client.query(
        `UPDATE hr.selection_stages
            SET status = $3,
                score = $4,
                completed_at = now(),
                metadata = metadata || $5::jsonb,
                reviewer_id = $6,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [
          stageId,
          actor.tenantId,
          stageStatus,
          finalScore,
          JSON.stringify({
            disc_assessment_id: assessment.id,
            disc_profile_code: assessment.profile_code,
            disc_profile_name: assessment.profile_name,
            disc_status: 'reviewed',
            disc_recommendation: input.recommendation,
          }),
          actor.userId,
        ],
      );

      const refreshed = await client.query<DiscAssessment>(
        `SELECT ${ASSESSMENT_SELECT} ${ASSESSMENT_FROM}
          WHERE d.id = $1 AND d.tenant_id = $2`,
        [assessment.id, actor.tenantId],
      );
      return refreshed.rows[0]!;
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
