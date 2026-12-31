import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import type {
  UpdateSelfAssessmentItemInput,
  UpdateSelfAssessmentPopulationInput,
} from './schemas.js';
import { loadAutoEvidence } from './auto-evidence.js';
import {
  assertCycleEditable,
  assertStandardEditable,
  isCycleLocked,
  resolveSstYear,
} from './year.js';

export interface SelfAssessmentActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export type SelfAssessmentItemStatus =
  | 'pending'
  | 'compliant'
  | 'partial'
  | 'non_compliant'
  | 'not_applicable';

export type SelfAssessmentCycle =
  | 'planear'
  | 'hacer'
  | 'verificar'
  | 'actuar';

interface ProfileRow {
  risk_level: string;
  worker_count: number;
  applicable_standard_count: number;
  standard_set: string;
  rationale: string | null;
}

interface AssessmentRow {
  id: string;
  status: string;
  year: number;
  risk_level: string;
  worker_count: number;
  standard_set: string;
  applicable_standard_count: number;
  applicable_item_count: number;
  applicable_weight: string;
  earned_score: string;
  compliance_pct: string;
  rating: string | null;
  auto_refreshed_at: Date | null;
  finalized_at: Date | null;
  independent_worker_count: number;
  cooperative_worker_count: number;
  student_worker_count: number;
  mission_worker_count: number;
  contractor_worker_count: number;
}

interface ItemRow {
  id: string;
  standard_id: string;
  code: string;
  title: string;
  description: string;
  verification_criteria: string | null;
  cycle: SelfAssessmentCycle;
  group_code: string;
  group_name: string;
  weight: string;
  sort_order: number;
  verification_mode: string;
  auto_rule: string | null;
  module_hint: string | null;
  action_path: string | null;
  action_label: string | null;
  evidence_kind: string;
  is_applicable: boolean;
  status: SelfAssessmentItemStatus;
  score: string;
  evidence: string | null;
  evidence_url: string | null;
  responsible: string | null;
  due_date: string | null;
  source: string;
  manual_override: boolean;
  auto_detail: Record<string, unknown> | null;
  notes: string | null;
  evaluated_at: Date | null;
}

const CYCLE_LABELS: Record<SelfAssessmentCycle, string> = {
  planear: 'Planear',
  hacer: 'Hacer',
  verificar: 'Verificar',
  actuar: 'Actuar',
};

const CYCLE_ORDER: SelfAssessmentCycle[] = [
  'planear',
  'hacer',
  'verificar',
  'actuar',
];

const AUTO_REFRESH_TTL_MS = 5 * 60 * 1000;

async function ctx(
  client: PoolClient,
  actor: SelfAssessmentActor,
  system = false,
): Promise<void> {
  if (system) {
    await client.query(
      `SELECT app.set_tenant_context($1, $2, $3),
              set_config('app.self_assessment_system', 'true', true)`,
      [actor.tenantId, actor.userId, actor.requestId],
    );
    return;
  }
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

function numberValue(value: string | number | null | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function scoreFor(
  status: SelfAssessmentItemStatus,
  weight: number,
): number {
  // Tabla de Valores del artículo 27: cumple = valor máximo; no cumple = 0.
  // "Parcial" es un estado de avance interno y no otorga puntaje oficial.
  // "No aplica" recibe el valor máximo del ítem, tal como en el formato.
  if (status === 'compliant' || status === 'not_applicable') {
    return Number(weight.toFixed(2));
  }
  return 0;
}

export function percentage(earned: number, weight: number): number {
  if (weight <= 0) return 100;
  return Number(((earned / weight) * 100).toFixed(2));
}

export function ratingFor(value: number): string {
  if (value < 60) return 'critico';
  if (value <= 85) return 'moderadamente_aceptable';
  return 'aceptable';
}

async function getProfile(
  client: PoolClient,
  tenantId: string,
): Promise<ProfileRow | null> {
  const result = await client.query<ProfileRow>(
    `SELECT risk_level::text, worker_count, applicable_standard_count,
            standard_set::text, rationale
       FROM sst.tenant_profiles
      WHERE tenant_id = $1`,
    [tenantId],
  );
  return result.rows[0] ?? null;
}

async function getAssessment(
  client: PoolClient,
  tenantId: string,
  year: number,
): Promise<AssessmentRow | null> {
  const result = await client.query<AssessmentRow>(
    `SELECT a.id, a.status::text, a.year, a.risk_level::text, a.worker_count,
            a.standard_set::text, a.applicable_standard_count,
            (
              SELECT count(*)::int
                FROM sst.self_assessment_items i
               WHERE i.assessment_id = a.id AND i.is_applicable
            ) AS applicable_item_count,
            a.applicable_weight::text, a.earned_score::text,
            a.compliance_pct::text, a.rating::text,
            a.auto_refreshed_at, a.finalized_at,
            a.independent_worker_count, a.cooperative_worker_count,
            a.student_worker_count, a.mission_worker_count,
            a.contractor_worker_count
       FROM sst.self_assessments a
      WHERE a.tenant_id = $1 AND a.year = $2`,
    [tenantId, year],
  );
  return result.rows[0] ?? null;
}

async function ensureAssessment(
  client: PoolClient,
  actor: SelfAssessmentActor,
  year: number,
): Promise<{
  assessmentId: string;
  finalized: boolean;
  autoRefreshedAt: Date | null;
  needsRecalc: boolean;
}> {
  const profile = await getProfile(client, actor.tenantId);
  if (!profile) {
    throw new AppError(
      'sst_profile_missing',
      'La empresa todavía no tiene perfil SST. Configura el riesgo y los trabajadores antes de autoevaluar.',
      409,
    );
  }

  let assessment = await getAssessment(client, actor.tenantId, year);

  if (assessment?.status === 'finalized') {
    return {
      assessmentId: assessment.id,
      finalized: true,
      autoRefreshedAt: assessment.auto_refreshed_at,
      needsRecalc: false,
    };
  }

  const snapshotSame = Boolean(
    assessment &&
      assessment.risk_level === profile.risk_level &&
      assessment.worker_count === profile.worker_count &&
      assessment.standard_set === profile.standard_set &&
      assessment.applicable_standard_count === profile.applicable_standard_count,
  );
  const itemsSynced = Boolean(
    assessment &&
      assessment.applicable_item_count === profile.applicable_standard_count,
  );

  if (assessment && snapshotSame && itemsSynced) {
    return {
      assessmentId: assessment.id,
      finalized: false,
      autoRefreshedAt: assessment.auto_refreshed_at,
      needsRecalc: false,
    };
  }

  if (!assessment) {
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO sst.self_assessments (
         tenant_id, year, risk_level, worker_count, standard_set,
         applicable_standard_count, created_by, updated_by
       ) VALUES ($1, $2, $3::app.risk_level, $4, $5::app.standard_set, $6, $7, $7)
       ON CONFLICT (tenant_id, year) DO NOTHING
       RETURNING id`,
      [
        actor.tenantId,
        year,
        profile.risk_level,
        profile.worker_count,
        profile.standard_set,
        profile.applicable_standard_count,
        actor.userId,
      ],
    );
    if (!inserted.rows[0]) {
      // Otro panel abrió la misma vigencia. La transacción ganadora ya creó sus ítems.
      const existing = await getAssessment(client, actor.tenantId, year);
      if (!existing) {
        throw new AppError('conflict', 'Vuelve a consultar la autoevaluación de la vigencia.', 409);
      }
      return {
        assessmentId: existing.id,
        finalized: existing.status === 'finalized',
        autoRefreshedAt: existing.auto_refreshed_at,
        needsRecalc: false,
      };
    }
    assessment = {
      id: inserted.rows[0].id,
      status: 'draft',
      year,
      risk_level: profile.risk_level,
      worker_count: profile.worker_count,
      standard_set: profile.standard_set,
      applicable_standard_count: profile.applicable_standard_count,
      applicable_item_count: 0,
      applicable_weight: '0',
      earned_score: '0',
      compliance_pct: '0',
      rating: null,
      auto_refreshed_at: null,
      finalized_at: null,
      independent_worker_count: 0,
      cooperative_worker_count: 0,
      student_worker_count: 0,
      mission_worker_count: 0,
      contractor_worker_count: 0,
    };
  } else if (!snapshotSame) {
    await client.query(
      `UPDATE sst.self_assessments
          SET risk_level = $2::app.risk_level,
              worker_count = $3,
              standard_set = $4::app.standard_set,
              applicable_standard_count = $5,
              updated_by = $6
        WHERE id = $1`,
      [
        assessment.id,
        profile.risk_level,
        profile.worker_count,
        profile.standard_set,
        profile.applicable_standard_count,
        actor.userId,
      ],
    );
  }

  // Crea los ítems que falten y reactiva los que vuelvan a aplicar.
  const inserted = await client.query(
    `INSERT INTO sst.self_assessment_items (
       assessment_id, tenant_id, standard_id, is_applicable, source, status
     )
     SELECT $1, $2, ts.standard_id, true,
            CASE WHEN sc.auto_rule IS NOT NULL THEN 'auto' ELSE 'manual' END,
            'pending'::sst.self_assessment_item_status
       FROM sst.tenant_standards ts
       JOIN sst.standards_catalog sc
         ON sc.id = ts.standard_id AND sc.deleted_at IS NULL
      WHERE ts.tenant_id = $2 AND ts.is_applicable
     ON CONFLICT (assessment_id, standard_id)
     DO UPDATE SET is_applicable = true`,
    [assessment.id, actor.tenantId],
  );

  if ((inserted.rowCount ?? 0) === 0 && assessment.applicable_item_count === 0) {
    throw new AppError(
      'sst_standards_missing',
      'La empresa no tiene estándares aplicables. Revisa el perfil SST y el plan contratado.',
      409,
    );
  }

  // Conserva los ítems históricos, pero sácalos del cálculo si el plan cambió.
  if (!snapshotSame) {
    await client.query(
      `UPDATE sst.self_assessment_items i
          SET is_applicable = false
        WHERE i.assessment_id = $1
          AND NOT EXISTS (
            SELECT 1
              FROM sst.tenant_standards ts
             WHERE ts.tenant_id = $2
               AND ts.standard_id = i.standard_id
               AND ts.is_applicable
          )`,
      [assessment.id, actor.tenantId],
    );
  }

  return {
    assessmentId: assessment.id,
    finalized: false,
    autoRefreshedAt: assessment.auto_refreshed_at,
    needsRecalc: !snapshotSame || (inserted.rowCount ?? 0) > 0,
  };
}

async function recalculateAssessment(
  client: PoolClient,
  actor: SelfAssessmentActor,
  assessmentId: string,
  year: number,
): Promise<void> {
  const items = await client.query<{
    id: string;
    auto_rule: string | null;
    manual_override: boolean;
    weight: string;
  }>(
    `SELECT i.id, sc.auto_rule, i.manual_override, sc.weight::text
       FROM sst.self_assessment_items i
       JOIN sst.standards_catalog sc ON sc.id = i.standard_id
      WHERE i.assessment_id = $1
        AND i.is_applicable`,
    [assessmentId],
  );

  const auto = await loadAutoEvidence(client, actor.tenantId, year);

  const updates: Array<{
    id: string;
    status: string;
    score: number;
    detail: string;
  }> = [];

  for (const item of items.rows) {
    if (!item.auto_rule || item.manual_override) continue;
    const result = auto.get(item.auto_rule);
    if (!result) continue;
    updates.push({
      id: item.id,
      status: result.status,
      score: scoreFor(result.status, numberValue(item.weight)),
      detail: JSON.stringify({
        rule: item.auto_rule,
        summary: result.summary,
        metrics: result.metrics,
      }),
    });
  }

  if (updates.length > 0) {
    await client.query(
      `UPDATE sst.self_assessment_items i
          SET status = v.status::sst.self_assessment_item_status,
              score = v.score,
              source = 'auto',
              auto_detail = v.detail::jsonb,
              evaluated_at = now()
         FROM unnest(
           $2::uuid[], $3::text[], $4::numeric[], $5::text[]
         ) AS v(id, status, score, detail)
        WHERE i.id = v.id
          AND i.assessment_id = $1
          AND (
            i.status IS DISTINCT FROM v.status::sst.self_assessment_item_status
            OR i.score IS DISTINCT FROM v.score
            OR i.auto_detail IS DISTINCT FROM v.detail::jsonb
          )`,
      [
        assessmentId,
        updates.map((item) => item.id),
        updates.map((item) => item.status),
        updates.map((item) => item.score),
        updates.map((item) => item.detail),
      ],
    );
  }

  await client.query(
    `WITH totals AS (
       SELECT
         coalesce(
           sum(sc.weight) FILTER (
             WHERE i.is_applicable
           ),
           0
         )::numeric(8,2) AS applicable_weight,
         coalesce(
           sum(i.score) FILTER (
             WHERE i.is_applicable
           ),
           0
         )::numeric(8,2) AS earned_score
         FROM sst.self_assessment_items i
         JOIN sst.standards_catalog sc ON sc.id = i.standard_id
        WHERE i.assessment_id = $1
     )
     UPDATE sst.self_assessments a
        SET applicable_weight = t.applicable_weight,
            earned_score = t.earned_score,
            compliance_pct = CASE
              WHEN t.applicable_weight > 0
                THEN round((t.earned_score / t.applicable_weight) * 100, 2)
              ELSE 100
            END,
            rating = CASE
              WHEN t.applicable_weight = 0 THEN 'aceptable'::sst.self_assessment_rating
              WHEN (t.earned_score / t.applicable_weight) * 100 < 60
                THEN 'critico'::sst.self_assessment_rating
              WHEN (t.earned_score / t.applicable_weight) * 100 <= 85
                THEN 'moderadamente_aceptable'::sst.self_assessment_rating
              ELSE 'aceptable'::sst.self_assessment_rating
            END,
            auto_refreshed_at = now()
      FROM totals t
     WHERE a.id = $1`,
    [assessmentId],
  );
}

async function buildResponse(
  client: PoolClient,
  tenantId: string,
  assessmentId: string,
) {
  const assessment = await client.query<AssessmentRow & { cycle_locked: boolean }>(
    `SELECT id, status::text, year, risk_level::text, worker_count,
            standard_set::text, applicable_standard_count,
            applicable_weight::text, earned_score::text,
            compliance_pct::text, rating::text,
            auto_refreshed_at, finalized_at,
            independent_worker_count, cooperative_worker_count,
            student_worker_count, mission_worker_count,
            contractor_worker_count,
            EXISTS (SELECT 1 FROM sst.cycles c
                     WHERE c.tenant_id = a.tenant_id AND c.year = a.year
                       AND c.status IN ('closed','closing')) AS cycle_locked
       FROM sst.self_assessments a
      WHERE id = $1 AND tenant_id = $2`,
    [assessmentId, tenantId],
  );
  const row = assessment.rows[0];
  if (!row) {
    throw new AppError('self_assessment_not_found', 'Autoevaluación no encontrada', 404);
  }

  const itemsResult = await client.query<ItemRow>(
    `SELECT i.id, sc.id AS standard_id, sc.code, sc.title, sc.description,
            sc.verification_criteria, sc.cycle::text, sc.group_code,
            sc.group_name, sc.weight::text, sc.sort_order,
            sc.verification_mode::text, sc.auto_rule, sc.module_hint,
            sc.action_path, sc.action_label, sc.evidence_kind,
            i.is_applicable, i.status::text, i.score::text, i.evidence,
            i.evidence_url, i.responsible, i.due_date::text, i.source,
            i.manual_override, i.auto_detail, i.notes, i.evaluated_at
       FROM sst.self_assessment_items i
       JOIN sst.standards_catalog sc ON sc.id = i.standard_id
      WHERE i.assessment_id = $1
        AND i.tenant_id = $2
        AND i.is_applicable
      ORDER BY sc.sort_order`,
    [assessmentId, tenantId],
  );

  const items = itemsResult.rows.map((item) => ({
    id: item.id,
    standard_id: item.standard_id,
    code: item.code,
    title: item.title,
    description: item.description,
    verification_criteria: item.verification_criteria,
    cycle: item.cycle,
    group_code: item.group_code,
    group_name: item.group_name,
    weight: numberValue(item.weight),
    sort_order: item.sort_order,
    verification_mode: item.verification_mode,
    auto_rule: item.auto_rule,
    module_hint: item.module_hint,
    action_path: item.action_path,
    action_label: item.action_label,
    evidence_kind: item.evidence_kind,
    status: item.status,
    score: numberValue(item.score),
    evidence: item.evidence,
    evidence_url: item.evidence_url,
    responsible: item.responsible,
    due_date: item.due_date,
    source: item.source,
    manual_override: item.manual_override,
    auto_detail: item.auto_detail,
    notes: item.notes,
    evaluated_at: item.evaluated_at,
  }));

  const summary = {
    total: items.length,
    compliant: items.filter((item) => item.status === 'compliant').length,
    partial: items.filter((item) => item.status === 'partial').length,
    non_compliant: items.filter((item) => item.status === 'non_compliant').length,
    pending: items.filter((item) => item.status === 'pending').length,
    not_applicable: items.filter((item) => item.status === 'not_applicable')
      .length,
    auto: items.filter((item) => item.source === 'auto').length,
    manual: items.filter((item) => item.source === 'manual').length,
    evaluated: items.filter((item) => item.status !== 'pending').length,
    compliance_pct: numberValue(row.compliance_pct),
    rating: row.rating ?? ratingFor(numberValue(row.compliance_pct)),
  };

  const cycles = CYCLE_ORDER.map((cycle) => {
    const cycleItems = items.filter((item) => item.cycle === cycle);
    const effective = cycleItems;
    const weight = effective.reduce((sum, item) => sum + item.weight, 0);
    const earned = effective.reduce((sum, item) => sum + item.score, 0);
    return {
      cycle,
      label: CYCLE_LABELS[cycle],
      weight: Number(weight.toFixed(2)),
      earned: Number(earned.toFixed(2)),
      compliance_pct: percentage(earned, weight),
      total: cycleItems.length,
      compliant: cycleItems.filter((item) => item.status === 'compliant')
        .length,
      partial: cycleItems.filter((item) => item.status === 'partial').length,
      non_compliant: cycleItems.filter(
        (item) => item.status === 'non_compliant',
      ).length,
      pending: cycleItems.filter((item) => item.status === 'pending').length,
    };
  }).filter((cycle) => cycle.total > 0);

  return {
    assessment: {
      id: row.id,
      year: row.year,
      status: row.status,
      cycle_locked: row.cycle_locked,
      risk_level: row.risk_level,
      worker_count: row.worker_count,
      standard_set: row.standard_set,
      applicable_standard_count: row.applicable_standard_count,
      applicable_weight: numberValue(row.applicable_weight),
      earned_score: numberValue(row.earned_score),
      compliance_pct: numberValue(row.compliance_pct),
      rating: row.rating ?? ratingFor(numberValue(row.compliance_pct)),
      auto_refreshed_at: row.auto_refreshed_at,
      finalized_at: row.finalized_at,
      independent_worker_count: row.independent_worker_count,
      cooperative_worker_count: row.cooperative_worker_count,
      student_worker_count: row.student_worker_count,
      mission_worker_count: row.mission_worker_count,
      contractor_worker_count: row.contractor_worker_count,
      external_worker_count:
        row.independent_worker_count +
        row.cooperative_worker_count +
        row.student_worker_count +
        row.mission_worker_count +
        row.contractor_worker_count,
      total_indicator_worker_count:
        row.worker_count +
        row.independent_worker_count +
        row.cooperative_worker_count +
        row.student_worker_count +
        row.mission_worker_count +
        row.contractor_worker_count,
    },
    summary,
    cycles,
    items,
  };
}

export async function getSelfAssessment(
  pool: Pool,
  actor: SelfAssessmentActor,
  input: { year?: number } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      // La lectura puede crear el borrador y refrescar los automáticos; la
      // escritura manual sigue exigiendo sst.manage en la ruta.
      await ctx(client, actor, true);
      const year = await resolveSstYear(client, actor.tenantId, input.year);
      if (await isCycleLocked(client, actor.tenantId, year)) {
        const existing = await getAssessment(client, actor.tenantId, year);
        if (!existing) {
          throw new AppError(
            'self_assessment_not_found',
            'No existe una autoevaluación histórica para esa vigencia cerrada.',
            404,
          );
        }
        return buildResponse(client, actor.tenantId, existing.id);
      }
      const { assessmentId, finalized, autoRefreshedAt, needsRecalc } =
        await ensureAssessment(client, actor, year);
      const stale =
        !autoRefreshedAt ||
        Date.now() - new Date(autoRefreshedAt).getTime() >
          AUTO_REFRESH_TTL_MS;
      if (!finalized && (needsRecalc || stale)) {
        await recalculateAssessment(client, actor, assessmentId, year);
      }
      return buildResponse(client, actor.tenantId, assessmentId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateSelfAssessmentItem(
  pool: Pool,
  actor: SelfAssessmentActor,
  itemId: string,
  input: UpdateSelfAssessmentItemInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);

      const item = await client.query<{
        id: string;
        assessment_id: string;
        year: number;
        status: string;
        weight: string;
      }>(
        `SELECT i.id, i.assessment_id, a.year, a.status::text, sc.weight::text
           FROM sst.self_assessment_items i
           JOIN sst.self_assessments a ON a.id = i.assessment_id
           JOIN sst.standards_catalog sc ON sc.id = i.standard_id
          WHERE i.id = $1 AND i.tenant_id = $2`,
        [itemId, actor.tenantId],
      );
      const row = item.rows[0];
      if (!row) {
        throw new AppError(
          'self_assessment_item_not_found',
          'Estándar de autoevaluación no encontrado',
          404,
        );
      }
      if (row.status === 'finalized') {
        throw new AppError(
          'self_assessment_finalized',
          'La autoevaluación ya está finalizada y no se puede modificar',
          409,
        );
      }
      await assertStandardEditable(client, actor.tenantId, row.year);

      await client.query(
        `UPDATE sst.self_assessment_items
            SET status = $2::sst.self_assessment_item_status,
                score = $3,
                evidence = $4,
                evidence_url = $5,
                responsible = $6,
                due_date = $7::date,
                notes = $8,
                source = 'manual',
                manual_override = true,
                evaluated_by = $9,
                evaluated_at = now()
          WHERE id = $1 AND tenant_id = $10`,
        [
          itemId,
          input.status,
          scoreFor(input.status, numberValue(row.weight)),
          input.evidence ?? null,
          input.evidence_url ?? null,
          input.responsible ?? null,
          input.due_date ?? null,
          input.notes ?? null,
          actor.userId,
          actor.tenantId,
        ],
      );

      await recalculateAssessment(
        client,
        actor,
        row.assessment_id,
        row.year,
      );
      return buildResponse(client, actor.tenantId, row.assessment_id);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function recalculateSelfAssessment(
  pool: Pool,
  actor: SelfAssessmentActor,
  year: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor, true);
      await assertStandardEditable(client, actor.tenantId, year);
      const assessment = await getAssessment(client, actor.tenantId, year);
      if (!assessment) {
        throw new AppError(
          'self_assessment_not_found',
          'Todavía no existe una autoevaluación para ese año',
          404,
        );
      }
      if (assessment.status === 'finalized') {
        throw new AppError(
          'self_assessment_finalized',
          'La autoevaluación ya está finalizada',
          409,
        );
      }
      await ensureAssessment(client, actor, year);
      await recalculateAssessment(client, actor, assessment.id, year);
      return buildResponse(client, actor.tenantId, assessment.id);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function updateSelfAssessmentPopulation(
  pool: Pool,
  actor: SelfAssessmentActor,
  year: number | undefined,
  input: UpdateSelfAssessmentPopulationInput,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      year = await resolveSstYear(client, actor.tenantId, year);
      await assertStandardEditable(client, actor.tenantId, year);
      const { assessmentId, finalized } = await ensureAssessment(
        client,
        actor,
        year,
      );
      if (finalized) {
        throw new AppError(
          'self_assessment_finalized',
          'La autoevaluación ya está finalizada y no se puede modificar',
          409,
        );
      }
      const updated = await client.query(
        `UPDATE sst.self_assessments
            SET independent_worker_count = $2,
                cooperative_worker_count = $3,
                student_worker_count = $4,
                mission_worker_count = $5,
                contractor_worker_count = $6,
                updated_by = $7,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $8 AND year = $9 AND status <> 'finalized'`,
        [
          assessmentId,
          input.independent_worker_count,
          input.cooperative_worker_count,
          input.student_worker_count,
          input.mission_worker_count,
          input.contractor_worker_count,
          actor.userId,
          actor.tenantId,
          year,
        ],
      );
      if (!updated.rowCount) {
        throw new AppError('self_assessment_finalized', 'La autoevaluación ya no admite cambios.', 409);
      }
      return buildResponse(client, actor.tenantId, assessmentId);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function finalizeSelfAssessment(
  pool: Pool,
  actor: SelfAssessmentActor,
  year: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      await assertCycleEditable(client, actor.tenantId, year);
      // Esperar las ediciones de la ficha antes de contar sus ítems pendientes.
      await client.query(
        'SELECT id FROM sst.self_assessments WHERE tenant_id = $1 AND year = $2 FOR UPDATE',
        [actor.tenantId, year],
      );
      const assessment = await getAssessment(client, actor.tenantId, year);
      if (!assessment) {
        throw new AppError(
          'self_assessment_not_found',
          'Todavía no existe una autoevaluación para ese año',
          404,
        );
      }
      if (assessment.status === 'finalized') {
        return buildResponse(client, actor.tenantId, assessment.id);
      }

      const pending = await client.query<{ n: number }>(
        `SELECT count(*)::int AS n
           FROM sst.self_assessment_items
          WHERE assessment_id = $1
            AND is_applicable
            AND status = 'pending'`,
        [assessment.id],
      );
      const pendingCount = pending.rows[0]?.n ?? 0;
      if (pendingCount > 0) {
        throw new AppError(
          'self_assessment_pending',
          `Aún hay ${pendingCount} estándares pendientes de evaluar. Completa la autoevaluación antes de finalizarla.`,
          409,
        );
      }

      await client.query(
        `UPDATE sst.self_assessments
            SET status = 'finalized',
                finalized_at = now(),
                finalized_by = $2,
                updated_by = $2
          WHERE id = $1`,
        [assessment.id, actor.userId],
      );
      return buildResponse(client, actor.tenantId, assessment.id);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
