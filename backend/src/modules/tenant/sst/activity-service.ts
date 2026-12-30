import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { executionReviewSchema } from './ecosystem-schemas.js';
import type { SyncActivity } from './plan-sync.js';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { activitySourceOf, type ActivitySource } from './activity-source.js';
import { resolveSstYear } from './year.js';

export interface ActivityActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export const activityExecutionInputSchema = z.object({
  executed_on: z.string().refine((date) => isoDate(date) === date, {
    message: 'La fecha de ejecución no es válida.',
  }),
  participants: z.number().int().min(0).max(100_000).optional().default(0),
  responsible: z.string().trim().max(200).optional(),
  evidence_path: z.string().trim().max(600).optional(),
  evidence_name: z.string().trim().max(255).optional(),
  result_summary: z.string().trim().max(2000).optional(),
  outcome: z
    .enum(['pending', 'effective', 'ineffective', 'inconclusive'])
    .optional(),
  review_notes: z.string().trim().max(600).optional(),
});

export interface ActivitySyncDesign {
  plan?: unknown;
  training?: unknown;
}

export interface ActivityMetricBucket {
  planned: number;
  executed: number;
  months: Record<number, { planned: number; executed: number }>;
}

export interface EmergencyActivityMetrics {
  interventions: ActivityMetricBucket;
  training: ActivityMetricBucket;
}

interface ParsedActivity {
  legacyId: string;
  kind: 'plan' | 'training';
  title: string;
  description: string | null;
  status: 'planned' | 'executed' | 'cancelled';
  source: ActivitySource | null;
  siteId: string | null;
  areaId: string | null;
  targetPopulation: string | null;
  responsible: string | null;
  standards: string[];
  progress: number;
  months: number[];
  evidencePath: string | null;
  evidenceName: string | null;
  metadata: Record<string, unknown>;
  executionReview: Record<string, unknown> | null;
  reevaluation: Record<string, unknown> | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function uuid(value: unknown): string | null {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
    ? value
    : null;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function numberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value
        .map(Number)
        .filter((item) => Number.isInteger(item) && item >= 1 && item <= 12),
    ),
  ].sort((a, b) => a - b);
}

function isoDate(value: unknown, year?: number): string | null {
  const candidate = text(value);
  if (!candidate || !/^\d{4}-\d{2}-\d{2}$/.test(candidate)) return null;
  const parsed = new Date(candidate + 'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== candidate) return null;
  if (year && !candidate.startsWith(`${year}-`)) return null;
  return candidate;
}

function padMonth(month: number) {
  return String(month).padStart(2, '0');
}

export function legacyExecutionDate(
  item: { execution_review?: unknown; months?: unknown },
  year: number,
): string {
  const review = isRecord(item.execution_review) ? item.execution_review : {};
  const reviewed = isoDate(review.date, year);
  if (reviewed) return reviewed;
  const months = numberArray(item.months);
  if (months.length > 0) return `${year}-${padMonth(months[0]!)}-01`;
  return `${year}-12-31`;
}

function parseItems(
  design: ActivitySyncDesign,
  kind: 'plan' | 'training',
): ParsedActivity[] {
  const raw = design[kind];
  if (!Array.isArray(raw)) return [];
  const result: ParsedActivity[] = [];
  for (const value of raw) {
    if (!isRecord(value)) continue;
    const legacyId = text(value.id);
    if (!legacyId) continue;
    const status =
      value.status === 'executed'
        ? 'executed'
        : value.status === 'cancelled'
          ? 'cancelled'
          : 'planned';
    const review = isRecord(value.execution_review)
      ? value.execution_review
      : null;
    const reevaluation = isRecord(value.reevaluation)
      ? value.reevaluation
      : null;
    const metadata: Record<string, unknown> = {};
    for (const key of [
      'resource',
      'population',
      'facilitator',
      'reschedules',
      'cancel_reason',
      'cancelled_at',
      'cancel_source',
      'reevaluation',
      'execution_review',
      'notify_user_id',
    ]) {
      if (value[key] !== undefined && value[key] !== null) {
        metadata[key] = value[key];
      }
    }
    result.push({
      legacyId: legacyId.slice(0, 120),
      kind,
      title: (
        text(kind === 'plan' ? value.activity : value.topic) ?? 'Actividad'
      ).slice(0, 260),
      description: text(
        kind === 'plan' ? value.resource : value.population,
      )?.slice(0, 600) ?? null,
      status,
      source: activitySourceOf(value),
      siteId: uuid(value.site_id),
      areaId: uuid(value.area_id),
      targetPopulation: text(value.population)?.slice(0, 300) ?? null,
      responsible: (
        text(value.responsible) ??
        text(value.facilitator) ??
        null
      )?.slice(0, 200) ?? null,
      standards: stringArray(value.standards),
      progress:
        typeof value.progress === 'number' && Number.isFinite(value.progress)
          ? Math.max(0, Math.min(100, Math.round(value.progress)))
          : status === 'executed'
            ? 100
            : 0,
      months: numberArray(value.months),
      evidencePath: text(value.evidence_path)?.slice(0, 600) ?? null,
      evidenceName: text(value.evidence_name)?.slice(0, 255) ?? null,
      metadata,
      executionReview: review,
      reevaluation,
    });
  }
  return result;
}

function reviewOutcome(
  review: Record<string, unknown> | null,
  reevaluation: Record<string, unknown> | null,
) {
  const direct = text(review?.outcome);
  if (
    direct &&
    ['pending', 'effective', 'ineffective', 'inconclusive'].includes(direct)
  ) {
    return direct;
  }
  const status = text(reevaluation?.status);
  // Cerrar la tarea no demuestra que la medida haya sido eficaz.
  if (status === 'in_progress' || status === 'planned') return 'pending';
  if (status === 'cancelled') return 'inconclusive';
  const effectiveness = text(reevaluation?.effectiveness);
  if (effectiveness === 'Eficaz') return 'effective';
  if (effectiveness === 'No eficaz') return 'ineffective';
  return 'pending';
}

/**
 * Mantiene sincronizadas las tablas normalizadas de actividades con el diseño
 * anual existente. Es idempotente y conserva las ejecuciones manuales que no
 * tengan `external_key = 'legacy'`.
 */
export async function syncCycleActivities(
  client: PoolClient,
  tenantId: string,
  cycleId: string,
  year: number,
  design: ActivitySyncDesign,
  userId?: string | null,
) {
  const items = [
    ...parseItems(design, 'plan'),
    ...parseItems(design, 'training'),
  ];

  const [sitesResult, areasResult, existingResult] = await Promise.all([
    client.query<{ id: string }>(
      `SELECT id::text AS id FROM core.sites
        WHERE tenant_id = $1 AND deleted_at IS NULL`,
      [tenantId],
    ),
    client.query<{ id: string }>(
      `SELECT id::text AS id FROM core.areas
        WHERE tenant_id = $1 AND deleted_at IS NULL`,
      [tenantId],
    ),
    client.query<{
      id: string;
      kind: string;
      legacy_id: string;
    }>(
      `SELECT id, kind, legacy_id FROM sst.activities
        WHERE tenant_id = $1 AND cycle_id = $2`,
      [tenantId, cycleId],
    ),
  ]);
  const validSites = new Set(sitesResult.rows.map((row) => row.id));
  const validAreas = new Set(areasResult.rows.map((row) => row.id));

  // Para orígenes con sede propia, heredar el alcance del registro origen.
  const sourceIds = [
    ...new Set(
      items
        .map((item) => uuid(item.source?.source_ref))
        .filter((value): value is string => Boolean(value)),
    ),
  ];
  const sourceSites = new Map<string, string>();
  if (sourceIds.length > 0) {
    const management = await client.query<{
      id: string;
      site_id: string | null;
    }>(
      `SELECT id::text AS id, site_id::text AS site_id
         FROM sst.management_records
        WHERE tenant_id = $1 AND id = ANY($2::uuid[]) AND deleted_at IS NULL`,
      [tenantId, sourceIds],
    );
    for (const row of management.rows) {
      if (row.site_id) sourceSites.set(row.id, row.site_id);
    }
    const controls = await client.query<{
      id: string;
      site_id: string | null;
    }>(
      `SELECT c.id::text AS id, r.site_id::text AS site_id
         FROM sst.risk_controls c
         JOIN sst.risk_assessments r
           ON r.id = c.risk_assessment_id AND r.tenant_id = c.tenant_id
        WHERE c.tenant_id = $1 AND c.id = ANY($2::uuid[])`,
      [tenantId, sourceIds],
    );
    for (const row of controls.rows) {
      if (row.site_id && !sourceSites.has(row.id)) {
        sourceSites.set(row.id, row.site_id);
      }
    }
  }

  const currentKeys = new Set(
    items.map((item) => `${item.kind}:${item.legacyId}`),
  );
  const stale = existingResult.rows
    .filter((row) => !currentKeys.has(`${row.kind}:${row.legacy_id}`))
    .map((row) => row.id);

  const enriched = items.map((item) => {
    const originSite = item.source?.source_ref
      ? sourceSites.get(item.source.source_ref)
      : null;
    const siteId =
      item.siteId && validSites.has(item.siteId)
        ? item.siteId
        : originSite && validSites.has(originSite)
          ? originSite
          : null;
    const areaId =
      item.areaId && validAreas.has(item.areaId) ? item.areaId : null;
    return {
      kind: item.kind,
      legacy_id: item.legacyId,
      title: item.title,
      description: item.description,
      status: item.status,
      source_module: item.source?.source.slice(0, 60) ?? null,
      source_id: item.source?.source_ref.slice(0, 160) ?? null,
      site_id: siteId,
      area_id: areaId,
      target_population: item.targetPopulation,
      responsible: item.responsible,
      standards: item.standards,
      progress: item.progress,
      evidence_path: item.evidencePath,
      evidence_name: item.evidenceName,
      metadata: item.metadata,
    };
  });

  if (enriched.length > 0) {
    await client.query(
      `INSERT INTO sst.activities (
         tenant_id, cycle_id, year, kind, legacy_id, title, description,
         status, source_module, source_id, site_id, area_id, target_population,
         responsible, standards, progress, evidence_path, evidence_name,
         metadata, created_by, updated_by
       )
       SELECT $1, $2, $3, x.kind, x.legacy_id, x.title, x.description,
              x.status, x.source_module, x.source_id, x.site_id, x.area_id,
              x.target_population, x.responsible, x.standards, x.progress,
              x.evidence_path, x.evidence_name, x.metadata, $4, $4
         FROM jsonb_to_recordset($5::jsonb) AS x(
           kind text, legacy_id text, title text, description text,
           status text, source_module text, source_id text, site_id uuid,
           area_id uuid, target_population text, responsible text,
           standards text[], progress integer, evidence_path text,
           evidence_name text, metadata jsonb
         )
       ON CONFLICT (tenant_id, cycle_id, kind, legacy_id) DO UPDATE SET
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         status = EXCLUDED.status,
         source_module = EXCLUDED.source_module,
         source_id = EXCLUDED.source_id,
         site_id = EXCLUDED.site_id,
         area_id = EXCLUDED.area_id,
         target_population = EXCLUDED.target_population,
         responsible = EXCLUDED.responsible,
         standards = EXCLUDED.standards,
         progress = EXCLUDED.progress,
         evidence_path = EXCLUDED.evidence_path,
         evidence_name = EXCLUDED.evidence_name,
         metadata = EXCLUDED.metadata,
         updated_by = EXCLUDED.updated_by,
         updated_at = now(),
         deleted_at = NULL`,
      [
        tenantId,
        cycleId,
        year,
        userId ?? null,
        JSON.stringify(enriched),
      ],
    );
  }

  if (stale.length > 0) {
    await client.query(
      `UPDATE sst.activities
          SET deleted_at = now(), updated_by = $2, updated_at = now()
        WHERE tenant_id = $1 AND id = ANY($3::uuid[]) AND deleted_at IS NULL`,
      [tenantId, userId ?? null, stale],
    );
  }

  await client.query(
    `DELETE FROM sst.activity_schedules
      WHERE tenant_id = $1
        AND activity_id IN (
          SELECT id FROM sst.activities
           WHERE tenant_id = $1 AND cycle_id = $2
        )`,
    [tenantId, cycleId],
  );
  const scheduled = enriched.filter((item) => {
    const source = items.find(
      (row) => row.kind === item.kind && row.legacyId === item.legacy_id,
    );
    return (source?.months.length ?? 0) > 0;
  });
  if (scheduled.length > 0) {
    const payload = scheduled.map((item) => {
      const source = items.find(
        (row) => row.kind === item.kind && row.legacyId === item.legacy_id,
      );
      return {
        kind: item.kind,
        legacy_id: item.legacy_id,
        months: source?.months ?? [],
      };
    });
    await client.query(
      `INSERT INTO sst.activity_schedules (tenant_id, activity_id, year, month)
       SELECT $1, a.id, $3, month
         FROM jsonb_to_recordset($4::jsonb) AS x(
           kind text, legacy_id text, months integer[]
         )
         JOIN sst.activities a
           ON a.tenant_id = $1 AND a.cycle_id = $2
          AND a.kind = x.kind AND a.legacy_id = x.legacy_id
         CROSS JOIN LATERAL unnest(x.months) AS month
       ON CONFLICT (activity_id, year, month) DO NOTHING`,
      [tenantId, cycleId, year, JSON.stringify(payload)],
    );
  }

  await client.query(
    `DELETE FROM sst.activity_sources
      WHERE tenant_id = $1
        AND activity_id IN (
          SELECT id FROM sst.activities
           WHERE tenant_id = $1 AND cycle_id = $2
        )`,
    [tenantId, cycleId],
  );
  const sourced = enriched.filter(
    (item) => item.source_module && item.source_id,
  );
  if (sourced.length > 0) {
    await client.query(
      `INSERT INTO sst.activity_sources (
         tenant_id, activity_id, source_module, source_id, site_id, area_id
       )
       SELECT $1, a.id, x.source_module, x.source_id, a.site_id, a.area_id
         FROM jsonb_to_recordset($3::jsonb) AS x(
           kind text, legacy_id text, source_module text, source_id text
         )
         JOIN sst.activities a
           ON a.tenant_id = $1 AND a.cycle_id = $2
          AND a.kind = x.kind AND a.legacy_id = x.legacy_id
       ON CONFLICT (activity_id, source_module, source_id) DO NOTHING`,
      [
        tenantId,
        cycleId,
        JSON.stringify(
          sourced.map((item) => ({
            kind: item.kind,
            legacy_id: item.legacy_id,
            source_module: item.source_module,
            source_id: item.source_id,
          })),
        ),
      ],
    );
  }

  await client.query(
    `DELETE FROM sst.activity_evidence
      WHERE tenant_id = $1
        AND activity_id IN (
          SELECT id FROM sst.activities
           WHERE tenant_id = $1 AND cycle_id = $2
        )`,
    [tenantId, cycleId],
  );
  const evidenced = enriched.filter((item) => item.evidence_path);
  if (evidenced.length > 0) {
    await client.query(
      `INSERT INTO sst.activity_evidence (
         tenant_id, activity_id, file_path, file_name
       )
       SELECT $1, a.id, x.evidence_path, x.evidence_name
         FROM jsonb_to_recordset($3::jsonb) AS x(
           kind text, legacy_id text, evidence_path text, evidence_name text
         )
         JOIN sst.activities a
           ON a.tenant_id = $1 AND a.cycle_id = $2
          AND a.kind = x.kind AND a.legacy_id = x.legacy_id
       ON CONFLICT (activity_id, file_path) DO NOTHING`,
      [
        tenantId,
        cycleId,
        JSON.stringify(
          evidenced.map((item) => ({
            kind: item.kind,
            legacy_id: item.legacy_id,
            evidence_path: item.evidence_path,
            evidence_name: item.evidence_name,
          })),
        ),
      ],
    );
  }

  await client.query(
    `DELETE FROM sst.activity_reviews rv
      USING sst.activities a
      WHERE rv.activity_id = a.id AND rv.tenant_id = $1
        AND a.tenant_id = $1 AND a.cycle_id = $2
        AND rv.external_key = 'legacy'`,
    [tenantId, cycleId],
  );
  await client.query(
    `DELETE FROM sst.activity_executions ex
      USING sst.activities a
      WHERE ex.activity_id = a.id AND ex.tenant_id = $1
        AND a.tenant_id = $1 AND a.cycle_id = $2
        AND ex.external_key = 'legacy'`,
    [tenantId, cycleId],
  );

  const executed = items
    .map((item) => {
      if (item.status !== 'executed') return null;
      return {
        kind: item.kind,
        legacy_id: item.legacyId,
        executed_on: legacyExecutionDate({
          months: item.months,
          execution_review: item.executionReview,
        }, year),
        responsible: item.responsible,
        evidence_path: item.evidencePath,
        evidence_name: item.evidenceName,
        result_summary:
          text(item.executionReview?.note) ??
          text(item.reevaluation?.follow_up),
        outcome: reviewOutcome(item.executionReview, item.reevaluation),
        review_notes:
          text(item.executionReview?.note) ??
          text(item.reevaluation?.follow_up),
        has_review: Boolean(item.executionReview || item.reevaluation),
        review_metadata: {
          execution_review: item.executionReview,
          reevaluation: item.reevaluation,
        },
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  if (executed.length > 0) {
    await client.query(
      `INSERT INTO sst.activity_executions (
         tenant_id, activity_id, cycle_id, year, executed_on, participants,
         responsible, evidence_path, evidence_name, result_summary, metadata,
         external_key, created_by, updated_by
       )
       SELECT $1, a.id, $2, $3, x.executed_on, 0, x.responsible,
              x.evidence_path, x.evidence_name, x.result_summary,
              '{"source":"legacy_design_sync"}'::jsonb, 'legacy', $4, $4
         FROM jsonb_to_recordset($5::jsonb) AS x(
           kind text, legacy_id text, executed_on date, responsible text,
           evidence_path text, evidence_name text, result_summary text
         )
         JOIN sst.activities a
           ON a.tenant_id = $1 AND a.cycle_id = $2
          AND a.kind = x.kind AND a.legacy_id = x.legacy_id
        WHERE NOT EXISTS (
          SELECT 1 FROM sst.activity_executions ex
           WHERE ex.activity_id = a.id AND ex.deleted_at IS NULL
             AND ex.external_key IS DISTINCT FROM 'legacy'
        )
       ON CONFLICT (activity_id, external_key) DO UPDATE SET
         executed_on = EXCLUDED.executed_on,
         responsible = EXCLUDED.responsible,
         evidence_path = EXCLUDED.evidence_path,
         evidence_name = EXCLUDED.evidence_name,
         result_summary = EXCLUDED.result_summary,
         metadata = EXCLUDED.metadata,
         updated_at = now(),
         deleted_at = NULL`,
      [
        tenantId,
        cycleId,
        year,
        userId ?? null,
        JSON.stringify(executed),
      ],
    );

    const reviewed = executed.filter((item) => item.has_review);
    if (reviewed.length > 0) {
      await client.query(
        `INSERT INTO sst.activity_reviews (
           tenant_id, activity_id, execution_id, reviewed_on, outcome, notes,
           metadata, external_key, created_by
         )
         SELECT $1, a.id, ex.id, x.executed_on, x.outcome, x.review_notes,
                x.review_metadata, 'legacy', $3
           FROM jsonb_to_recordset($4::jsonb) AS x(
             kind text, legacy_id text, executed_on date, outcome text,
             review_notes text, review_metadata jsonb
           )
           JOIN sst.activities a
             ON a.tenant_id = $1 AND a.cycle_id = $2
            AND a.kind = x.kind AND a.legacy_id = x.legacy_id
           LEFT JOIN LATERAL (
             SELECT id FROM sst.activity_executions ex
              WHERE ex.activity_id = a.id AND ex.deleted_at IS NULL
              ORDER BY (ex.executed_on = x.executed_on) DESC, ex.executed_on DESC, ex.created_at DESC
              LIMIT 1
           ) ex ON true
          WHERE NOT EXISTS (
            SELECT 1 FROM sst.activity_reviews saved
             WHERE saved.activity_id = a.id AND saved.execution_id = ex.id
               AND saved.reviewed_on = x.executed_on AND saved.outcome = x.outcome
               AND coalesce(saved.notes, '') = coalesce(x.review_notes, '')
               AND saved.external_key IS DISTINCT FROM 'legacy'
          )
         ON CONFLICT (activity_id, external_key) DO UPDATE SET
           execution_id = EXCLUDED.execution_id,
           reviewed_on = EXCLUDED.reviewed_on,
           outcome = EXCLUDED.outcome,
           notes = EXCLUDED.notes,
           metadata = EXCLUDED.metadata,
           updated_at = now()`,
        [
          tenantId,
          cycleId,
          userId ?? null,
          JSON.stringify(
            reviewed.map((item) => ({
              kind: item.kind,
              legacy_id: item.legacy_id,
              executed_on: item.executed_on,
              outcome: item.outcome,
              review_notes: item.review_notes,
              review_metadata: item.review_metadata,
            })),
          ),
        ],
      );
    }
  }
}

// Resolver la revisión más reciente antes de comprobar la sede.
export const activityScopeSql = `(
  app.has_tenant_wide_access()
  OR CASE
    WHEN a.site_id IS NOT NULL THEN app.is_site_accessible(a.site_id)
    WHEN a.source_module = 'threat'
      OR a.legacy_id LIKE 'plan-threat-%'
      OR a.legacy_id LIKE 'training-threat-%'
    THEN EXISTS (
      SELECT 1 FROM core.sites visible_site
       WHERE visible_site.tenant_id = a.tenant_id
         AND visible_site.deleted_at IS NULL
         AND app.is_site_accessible(visible_site.id)
         AND visible_site.id::text = (
           SELECT r.payload->>'site' FROM sst.annual_reviews r
            WHERE r.tenant_id = a.tenant_id AND r.year = a.year
              AND r.kind = 'threat'
              AND r.entry_id::text = CASE
                WHEN a.source_id IS NOT NULL
                  AND a.legacy_id <> a.kind || '-threat-' || a.source_id
                THEN a.source_id
                ELSE regexp_replace(
                  regexp_replace(a.legacy_id, '^(plan|training)-threat-', ''),
                  '-(people|resources|processes)$', ''
                )
              END
            ORDER BY r.revision DESC LIMIT 1
         )
    )
    ELSE true
  END
)`;

export async function listActivities(
  pool: Pool,
  actor: ActivityActor,
  year?: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      year = await resolveSstYear(client, actor.tenantId, year);
      const result = await client.query(
        `SELECT a.id, a.kind, a.status, a.legacy_id, a.title, a.description,
                a.year, a.site_id, s.name AS site_name, a.area_id,
                ar.name AS area_name, a.target_population, a.responsible,
                a.standards, a.progress, a.evidence_path, a.evidence_name,
                a.source_module, a.source_id, a.metadata,
                coalesce((
                  SELECT jsonb_agg(jsonb_build_object(
                    'id', sc.id, 'year', sc.year, 'month', sc.month,
                    'planned_date', sc.planned_date, 'notes', sc.notes
                  ) ORDER BY sc.month)
                    FROM sst.activity_schedules sc
                   WHERE sc.activity_id = a.id
                ), '[]'::jsonb) AS schedules,
                coalesce((
                  SELECT jsonb_agg(jsonb_build_object(
                    'id', ex.id, 'executed_on', ex.executed_on,
                    'participants', ex.participants,
                    'responsible', ex.responsible,
                    'evidence_path', ex.evidence_path,
                    'evidence_name', ex.evidence_name,
                    'result_summary', ex.result_summary
                  ) ORDER BY ex.executed_on DESC)
                    FROM sst.activity_executions ex
                   WHERE ex.activity_id = a.id AND ex.deleted_at IS NULL
                ), '[]'::jsonb) AS executions,
                coalesce((
                  SELECT jsonb_agg(jsonb_build_object(
                    'source_module', so.source_module,
                    'source_id', so.source_id
                  ))
                    FROM sst.activity_sources so
                   WHERE so.activity_id = a.id
                ), '[]'::jsonb) AS sources,
                coalesce((
                  SELECT jsonb_agg(jsonb_build_object(
                    'id', rv.id, 'outcome', rv.outcome,
                    'reviewed_on', rv.reviewed_on, 'notes', rv.notes
                  ) ORDER BY rv.reviewed_on DESC NULLS LAST)
                    FROM sst.activity_reviews rv
                   WHERE rv.activity_id = a.id
                ), '[]'::jsonb) AS reviews
           FROM sst.activities a
           LEFT JOIN core.sites s
             ON s.id = a.site_id AND s.deleted_at IS NULL
           LEFT JOIN core.areas ar
             ON ar.id = a.area_id AND ar.deleted_at IS NULL
          WHERE a.tenant_id = $1 AND a.year = $2
            AND a.deleted_at IS NULL
            AND ${activityScopeSql}
          ORDER BY a.kind, a.created_at, a.id`,
        [actor.tenantId, year],
      );
      return { year, items: result.rows };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function createActivityExecution(
  pool: Pool,
  actor: ActivityActor,
  activityId: string,
  input: z.infer<typeof activityExecutionInputSchema>,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const activityResult = await client.query<{
        id: string;
        cycle_id: string;
        year: number;
        kind: 'plan' | 'training';
        legacy_id: string;
        responsible: string | null;
        site_id: string | null;
        activity_status: string;
        cycle_status: string;
        design: unknown;
      }>(
        `SELECT a.id, a.cycle_id, a.year, a.kind, a.legacy_id,
                a.responsible, a.site_id, a.status AS activity_status, c.status::text AS cycle_status,
                c.design
           FROM sst.activities a
           JOIN sst.cycles c ON c.id = a.cycle_id
          WHERE a.tenant_id = $1 AND a.id = $2::uuid
            AND a.deleted_at IS NULL
            AND ${activityScopeSql}
          FOR UPDATE OF a, c`,
        [actor.tenantId, activityId],
      );
      const activity = activityResult.rows[0];
      if (!activity) {
        throw new AppError(
          'not_found',
          'La actividad no existe o no está disponible en tu ámbito.',
          404,
        );
      }
      if (activity.activity_status === 'cancelled') {
        throw new AppError('conflict', 'No se puede ejecutar una actividad cancelada.', 409);
      }
      if (activity.cycle_status === 'closed' || activity.cycle_status === 'closing') {
        throw new AppError(
          'conflict',
          'No se pueden registrar ejecuciones en un ciclo cerrado.',
          409,
        );
      }
      if (!input.executed_on.startsWith(`${activity.year}-`)) {
        throw new AppError(
          'bad_request',
          'La fecha de ejecución debe pertenecer a la vigencia de la actividad.',
          400,
        );
      }
      const path = input.evidence_path?.trim() || null;
      if (path && (!path.startsWith(actor.tenantId + '/') ||
          path.split('/').some(part => !part || part === '.' || part === '..'))) {
        throw new AppError('bad_request', 'La evidencia debe pertenecer a la empresa.', 400);
      }
      const review = executionReviewSchema.safeParse({
        date: input.executed_on,
        outcome: input.outcome ?? 'pending',
        note: input.review_notes ?? '',
      });
      if (!review.success) {
        throw new AppError('bad_request', review.error.issues[0]!.message, 400);
      }
      const design = isRecord(activity.design) ? structuredClone(activity.design) : {};
      const list = design[activity.kind];
      const index = Array.isArray(list)
        ? list.findIndex(value => isRecord(value) && value.id === activity.legacy_id)
        : -1;
      const before = Array.isArray(list) && index >= 0 ? list[index] as SyncActivity : null;
      if (before?.status === 'cancelled') {
        throw new AppError('conflict', 'La actividad fue cancelada en el plan.', 409);
      }
      const previousDate = isRecord(before?.execution_review)
        ? isoDate(before.execution_review.date, activity.year)
        : null;
      const execution = await client.query<{
        id: string;
        executed_on: string;
        participants: number;
        responsible: string | null;
        evidence_path: string | null;
        evidence_name: string | null;
        result_summary: string | null;
      }>(
        `INSERT INTO sst.activity_executions (
           tenant_id, activity_id, cycle_id, year, executed_on, participants,
           responsible, evidence_path, evidence_name, result_summary, metadata,
           created_by, updated_by
         ) VALUES (
           $1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10, $11::jsonb, $12, $12
         )
         RETURNING id, executed_on::text AS executed_on, participants,
                   responsible, evidence_path, evidence_name, result_summary`,
        [
          actor.tenantId,
          activity.id,
          activity.cycle_id,
          activity.year,
          input.executed_on,
          input.participants ?? 0,
          input.responsible ?? activity.responsible,
          path,
          path ? input.evidence_name || null : null,
          input.result_summary ?? null,
          JSON.stringify({ source: 'manual_activity_execution' }),
          actor.userId,
        ],
      );
      const executionRow = execution.rows[0]!;
      if (input.outcome || input.review_notes) {
        await client.query(
          `INSERT INTO sst.activity_reviews (
             tenant_id, activity_id, execution_id, reviewed_on, outcome,
             notes, metadata, created_by
           ) VALUES ($1, $2, $3, $4::date, $5, $6, $7::jsonb, $8)`,
          [
            actor.tenantId,
            activity.id,
            executionRow.id,
            input.executed_on,
            review.data.outcome,
            review.data.note || null,
            JSON.stringify({ source: 'manual_activity_execution' }),
            actor.userId,
          ],
        );
      }
      // Conservar la ejecución retroactiva sin reemplazar el resumen vigente.
      if (previousDate && previousDate > input.executed_on) {
        return { activity_id: activity.id, execution: executionRow };
      }
      await client.query(
        `UPDATE sst.activities
            SET status = 'executed', progress = 100,
                evidence_path = coalesce($3::text, evidence_path),
                evidence_name = CASE WHEN $3::text IS NULL THEN evidence_name ELSE $4::text END,
                updated_by = $2, updated_at = now()
          WHERE id = $1`,
        [activity.id, actor.userId, path, input.evidence_name || null],
      );
      if (Array.isArray(list) && before) {
        const after: SyncActivity = {
          ...before,
          status: 'executed',
          progress: 100,
          execution_review: review.data,
          ...(path ? { evidence_path: path, evidence_name: input.evidence_name || null } : {}),
        };
        list[index] = after;
        const { pushActivityToOrigin } = await import('./plan-sync.js');
        await pushActivityToOrigin(
          client, actor.tenantId, activity.year, activity.kind, after, before, actor.userId,
        );
        await client.query(
          `UPDATE sst.cycles
              SET design = $2::jsonb, updated_by = $3, updated_at = now()
            WHERE id = $1 AND tenant_id = $4`,
          [activity.cycle_id, JSON.stringify(design), actor.userId, actor.tenantId],
        );
      }
      return {
        activity_id: activity.id,
        execution: executionRow,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export function emergencyMetricsFromActivities(
  rows: Array<{
    kind: string;
    status: string;
    months?: number[] | null;
    execution_months?: number[] | null;
  }>,
): EmergencyActivityMetrics {
  const interventions: ActivityMetricBucket = {
    planned: 0,
    executed: 0,
    months: {},
  };
  const training: ActivityMetricBucket = {
    planned: 0,
    executed: 0,
    months: {},
  };
  for (const row of rows) {
    if (row.status === 'cancelled') continue;
    const bucket = row.kind === 'training' ? training : interventions;
    const months = numberArray(row.months);
    const executionMonths = numberArray(row.execution_months);
    bucket.planned += 1;
    if (executionMonths.length > 0) bucket.executed += 1;
    for (const month of months) {
      const current = bucket.months[month] ?? { planned: 0, executed: 0 };
      current.planned += 1;
      bucket.months[month] = current;
    }
    for (const month of executionMonths) {
      const current = bucket.months[month] ?? { planned: 0, executed: 0 };
      current.executed += 1;
      bucket.months[month] = current;
    }
  }
  return { interventions, training };
}
