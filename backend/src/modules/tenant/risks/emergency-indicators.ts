import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { emergencyMetricsFromActivities } from '../sst/activity-service.js';
import { activitySourceOf } from '../sst/activity-source.js';
import type { RiskActor } from './service.js';

// Group by local execution month. Follow-up reflects current progress on that cohort.
export const emergencyMetricsSql = `
WITH sites AS (
 SELECT id FROM core.sites WHERE tenant_id=$1 AND deleted_at IS NULL
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(id))
), latest AS (
 SELECT DISTINCT ON (entry_id) entry_id,
   payload->>'site' AS site, payload->>'drillId' AS drill_id
 FROM sst.annual_reviews WHERE tenant_id=$1 AND year=$2 AND kind='threat'
 ORDER BY entry_id,revision DESC
), threats AS (
 SELECT t.entry_id, t.site, t.drill_id
 FROM latest t JOIN sites s ON s.id::text=t.site
), simulated AS (
 SELECT t.entry_id, d.id AS drill_id,
   extract(month FROM d.executed_at AT TIME ZONE 'America/Bogota')::int AS month
 FROM threats t
 JOIN sst.emergency_drills d ON d.tenant_id=$1 AND d.id::text=t.drill_id
   AND d.site_id::text=t.site AND d.deleted_at IS NULL
   AND d.drill_type='simulacro' AND d.status='executed'
   AND d.executed_at >= (make_date($2,1,1)::timestamp AT TIME ZONE 'America/Bogota')
   AND d.executed_at < (make_date($2+1,1,1)::timestamp AT TIME ZONE 'America/Bogota')
), brigade_sites AS (
 SELECT DISTINCT b.site_id FROM sst.emergency_brigades b
 JOIN sst.emergency_brigade_members m ON m.brigade_id=b.id
   AND m.tenant_id=b.tenant_id AND m.deleted_at IS NULL AND m.status='active'
 JOIN sites s ON s.id=b.site_id
 WHERE b.tenant_id=$1 AND b.deleted_at IS NULL AND b.status='active'
), executions AS (
 SELECT d.id,d.site_id,extract(month FROM d.executed_at AT TIME ZONE 'America/Bogota')::int AS month
 FROM sst.emergency_drills d JOIN sites s ON s.id=d.site_id
 WHERE d.tenant_id=$1 AND d.status='executed' AND d.deleted_at IS NULL AND d.drill_type='simulacro'
 AND d.executed_at >= (make_date($2,1,1)::timestamp AT TIME ZONE 'America/Bogota')
 AND d.executed_at < (make_date($2+1,1,1)::timestamp AT TIME ZONE 'America/Bogota')
 AND (nullif(trim(d.findings),'') IS NOT NULL OR nullif(trim(d.actions),'') IS NOT NULL)
), counts AS (
 SELECT d.month,count(distinct d.id)::int AS eligible,
 count(distinct d.id) FILTER (WHERE m.id IS NOT NULL)::int AS linked,
 count(m.id)::int AS actions,
 count(m.id) FILTER (WHERE m.status='verified' AND m.metadata->>'effectiveness'='Eficaz')::int AS effective
 FROM executions d LEFT JOIN sst.management_records m ON m.site_id=d.site_id AND m.tenant_id=$1
 AND m.deleted_at IS NULL AND m.record_type='mejora' AND m.status<>'cancelled'
 AND m.metadata->>'source'='emergency_drill' AND m.metadata->>'drill_id'=d.id::text
 GROUP BY d.month
), simulated_months AS (
 SELECT month,count(distinct entry_id)::int AS simulated
 FROM simulated GROUP BY month
)
SELECT app.has_tenant_wide_access() AS tenant_wide,
 ARRAY(SELECT id::text FROM sites) AS visible_sites,
 ARRAY(SELECT entry_id::text FROM threats) AS visible_threats,
 (SELECT count(*) FROM sites)::int AS sites,
 (SELECT count(*) FROM threats)::int AS threats,
 (SELECT count(distinct site) FROM threats)::int AS covered,
 (SELECT count(*) FROM brigade_sites)::int AS brigade_sites,
 (SELECT count(distinct entry_id) FROM simulated)::int AS simulated_threats,
 coalesce((SELECT jsonb_agg(counts ORDER BY month) FROM counts),'[]'::jsonb) AS months,
 coalesce((SELECT jsonb_agg(simulated_months ORDER BY month) FROM simulated_months),'[]'::jsonb) AS simulated_months`;

// Performance fields are optional so historical drills still contribute to the rest of the indicators.
export const emergencyPerformanceSql = `
WITH sites AS (
 SELECT id FROM core.sites WHERE tenant_id=$1 AND deleted_at IS NULL
 AND (app.has_tenant_wide_access() OR app.is_site_accessible(id))
), executed AS (
 SELECT d.id, extract(month FROM d.executed_at AT TIME ZONE 'America/Bogota')::int AS month,
   d.objective, d.response_time_seconds, d.evacuation_time_seconds,
   d.expected_participants, d.participants_count
 FROM sst.emergency_drills d JOIN sites s ON s.id=d.site_id
 WHERE d.tenant_id=$1 AND d.deleted_at IS NULL AND d.drill_type='simulacro'
   AND d.status='executed'
   AND d.executed_at >= (make_date($2,1,1)::timestamp AT TIME ZONE 'America/Bogota')
   AND d.executed_at < (make_date($2+1,1,1)::timestamp AT TIME ZONE 'America/Bogota')
)
SELECT month,
 count(*)::int AS drills,
 count(*) FILTER (WHERE nullif(trim(objective),'') IS NOT NULL)::int AS objectives,
 count(response_time_seconds)::int AS response_count,
 coalesce(sum(response_time_seconds),0)::int AS response_sum,
 count(evacuation_time_seconds)::int AS evacuation_count,
 coalesce(sum(evacuation_time_seconds),0)::int AS evacuation_sum,
 count(*) FILTER (WHERE expected_participants > 0 AND participants_count IS NOT NULL)::int AS participation_count,
 coalesce(sum(expected_participants) FILTER (WHERE expected_participants > 0 AND participants_count IS NOT NULL),0)::int AS expected_sum,
 coalesce(sum(participants_count) FILTER (WHERE expected_participants > 0 AND participants_count IS NOT NULL),0)::int AS participants_sum
FROM executed GROUP BY month ORDER BY month`;

export type EmergencyPerformanceRow = {
  month?: number;
  drills: number;
  objectives: number;
  response_count: number;
  response_sum: number;
  evacuation_count: number;
  evacuation_sum: number;
  participation_count: number;
  expected_sum: number;
  participants_sum: number;
};

export type EmergencyPerformance = {
  drills: number;
  objectives: number;
  averageResponseSeconds: number | null;
  averageEvacuationSeconds: number | null;
  participationRate: number | null;
  expectedParticipants: number;
  participants: number;
};

export type EmergencyDesignMetric = {
  planned: number;
  executed: number;
  months: Record<number, { planned: number; executed: number }>;
};

export type EmergencyDesignMetrics = {
  interventions: EmergencyDesignMetric;
  training: EmergencyDesignMetric;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

function emptyPerformance(): EmergencyPerformance {
  return {
    drills: 0,
    objectives: 0,
    averageResponseSeconds: null,
    averageEvacuationSeconds: null,
    participationRate: null,
    expectedParticipants: 0,
    participants: 0,
  };
}

export function summarizePerformance(
  rows: Array<Partial<EmergencyPerformanceRow>>,
): EmergencyPerformance {
  const totals = rows.reduce<{
    drills: number;
    objectives: number;
    responseCount: number;
    responseSum: number;
    evacuationCount: number;
    evacuationSum: number;
    expectedSum: number;
    participantsSum: number;
  }>(
    (sum, row) => ({
      drills: sum.drills + Number(row.drills ?? 0),
      objectives: sum.objectives + Number(row.objectives ?? 0),
      responseCount: sum.responseCount + Number(row.response_count ?? 0),
      responseSum: sum.responseSum + Number(row.response_sum ?? 0),
      evacuationCount:
        sum.evacuationCount + Number(row.evacuation_count ?? 0),
      evacuationSum: sum.evacuationSum + Number(row.evacuation_sum ?? 0),
      expectedSum: sum.expectedSum + Number(row.expected_sum ?? 0),
      participantsSum:
        sum.participantsSum + Number(row.participants_sum ?? 0),
    }),
    {
      drills: 0,
      objectives: 0,
      responseCount: 0,
      responseSum: 0,
      evacuationCount: 0,
      evacuationSum: 0,
      expectedSum: 0,
      participantsSum: 0,
    },
  );
  if (!totals.drills) return emptyPerformance();
  return {
    drills: totals.drills,
    objectives: totals.objectives,
    averageResponseSeconds: totals.responseCount
      ? Math.round(totals.responseSum / totals.responseCount)
      : null,
    averageEvacuationSeconds: totals.evacuationCount
      ? Math.round(totals.evacuationSum / totals.evacuationCount)
      : null,
    participationRate: totals.expectedSum > 0
      ? round2(totals.participantsSum / totals.expectedSum)
      : null,
    expectedParticipants: totals.expectedSum,
    participants: totals.participantsSum,
  };
}

interface EmergencyScope {
  sites: ReadonlySet<string>;
  threats: ReadonlySet<string>;
}

function visibleActivity(item: Record<string, unknown>, scope?: EmergencyScope) {
  if (!scope) return true;
  if (item.site_id) return scope.sites.has(String(item.site_id));
  const source = activitySourceOf(item);
  if (source?.source !== 'threat') return false;
  // La migración inicial conservaba la dimensión en source_id.
  const ref = source.source_ref;
  const legacy = typeof item.id === 'string' && item.id.endsWith('-threat-' + ref);
  return scope.threats.has(ref) || (legacy &&
    scope.threats.has(ref.replace(/-(people|resources|processes)$/, '')));
}

function countDesignItems(
  items: unknown,
  prefix: string,
  year: number,
  scope?: EmergencyScope,
): EmergencyDesignMetric {
  const result: EmergencyDesignMetric = { planned: 0, executed: 0, months: {} };
  if (!Array.isArray(items)) return result;
  for (const value of items) {
    if (!value || typeof value !== 'object') continue;
    const item = value as Record<string, unknown>;
    if (typeof item.id !== 'string' || !item.id.startsWith(prefix)) continue;
    if (item.status === 'cancelled' || !visibleActivity(item, scope)) continue;
    const executed = item.status === 'executed';
    result.planned += 1;
    if (executed) result.executed += 1;
    const review = item.execution_review;
    const reviewDate =
      review && typeof review === 'object'
        ? (review as Record<string, unknown>).date
        : null;
    const scheduledMonths = Array.isArray(item.months)
      ? [
          ...new Set(
            item.months
              .map(Number)
              .filter((n) => Number.isInteger(n) && n >= 1 && n <= 12),
          ),
        ]
      : [];
    const reviewMonth =
      executed &&
      typeof reviewDate === 'string' &&
      reviewDate.startsWith(year + '-')
        ? Number(reviewDate.slice(5, 7))
        : null;
    const executionMonth =
      reviewMonth && reviewMonth >= 1 && reviewMonth <= 12
        ? reviewMonth
        : executed && scheduledMonths.length > 0
          ? scheduledMonths[0]!
          : null;
    const plannedMonths =
      scheduledMonths.length > 0
        ? scheduledMonths
        : executionMonth
          ? [executionMonth]
          : [];
    for (const month of plannedMonths) {
      const current = result.months[month] ?? { planned: 0, executed: 0 };
      current.planned += 1;
      result.months[month] = current;
    }
    if (executionMonth) {
      const current = result.months[executionMonth] ?? {
        planned: 0,
        executed: 0,
      };
      current.executed += 1;
      result.months[executionMonth] = current;
    }
  }
  return result;
}

export function emergencyDesignMetrics(
  design: unknown,
  year: number,
  scope?: EmergencyScope,
): EmergencyDesignMetrics {
  const root =
    design && typeof design === 'object'
      ? (design as Record<string, unknown>)
      : {};
  return {
    interventions: countDesignItems(root.plan, 'plan-threat-', year, scope),
    training: countDesignItems(root.training, 'training-threat-', year, scope),
  };
}

export async function emergencyIndicators(
  pool: Pool,
  actor: RiskActor,
  year: number,
) {
  return withTransaction(pool, async (client) => {
    await setTenantContext(
      client,
      actor.tenantId,
      actor.userId,
      actor.requestId,
    );
    const metrics = await client.query<{
      tenant_wide: boolean;
      visible_sites: string[];
      visible_threats: string[];
      sites: number;
      threats: number;
      covered: number;
      brigade_sites: number;
      simulated_threats: number;
      months: Array<{
        month: number;
        eligible: number;
        linked: number;
        actions: number;
        effective: number;
      }>;
      simulated_months: Array<{ month: number; simulated: number }>;
    }>(emergencyMetricsSql, [actor.tenantId, year]);
    const performanceRows = await client.query<EmergencyPerformanceRow>(
      emergencyPerformanceSql,
      [actor.tenantId, year],
    );
    const designRows = await client.query<{ design: unknown }>(
      'SELECT design FROM sst.cycles WHERE tenant_id=$1 AND year=$2',
      [actor.tenantId, year],
    );
    const activityRows = await client.query<{
      legacy_id: string;
      source_id: string | null;
      site_id: string | null;
      kind: string;
      status: string;
      months: number[];
      execution_months: number[];
    }>(
      `SELECT a.kind, a.status, a.legacy_id, a.source_id, a.site_id,
              coalesce(array_agg(DISTINCT sc.month)
                FILTER (WHERE sc.month IS NOT NULL), '{}') AS months,
              coalesce(array_agg(DISTINCT extract(month FROM ex.executed_on)::int)
                FILTER (WHERE ex.id IS NOT NULL), '{}') AS execution_months
         FROM sst.activities a
         LEFT JOIN sst.activity_schedules sc
           ON sc.activity_id = a.id AND sc.year = a.year
         LEFT JOIN sst.activity_executions ex
           ON ex.activity_id = a.id AND ex.year = a.year
          AND ex.deleted_at IS NULL
        WHERE a.tenant_id = $1 AND a.year = $2
          AND a.deleted_at IS NULL
          AND (a.source_module = 'threat'
               OR a.legacy_id LIKE 'plan-threat-%'
               OR a.legacy_id LIKE 'training-threat-%')
          AND (a.site_id IS NULL
               OR app.has_tenant_wide_access()
               OR app.is_site_accessible(a.site_id))
        GROUP BY a.id, a.kind, a.status`,
      [actor.tenantId, year],
    );
    const hasActivityModel = await client.query(
      `SELECT 1 FROM sst.activities
        WHERE tenant_id = $1 AND year = $2 AND deleted_at IS NULL
        LIMIT 1`,
      [actor.tenantId, year],
    );
    const row = metrics.rows[0]!;
    const drillMonths = new Map(
      (row.months ?? []).map((item) => [Number(item.month), item]),
    );
    const simulatedMonths = new Map(
      (row.simulated_months ?? []).map((item) => [
        Number(item.month),
        Number(item.simulated),
      ]),
    );
    const perfMonths = new Map(
      performanceRows.rows.map((item) => [Number(item.month), item]),
    );
    const scope = row.tenant_wide ? undefined : {
      sites: new Set(row.visible_sites),
      threats: new Set(row.visible_threats),
    };
    const design = hasActivityModel.rowCount
      ? emergencyMetricsFromActivities(activityRows.rows.filter((activity) =>
          visibleActivity({
            id: activity.legacy_id,
            site_id: activity.site_id,
            source: 'threat',
            source_ref: activity.source_id,
          }, scope),
        ))
      : emergencyDesignMetrics(designRows.rows[0]?.design, year, scope);
    const months = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      const drill = drillMonths.get(month);
      const perf = perfMonths.get(month);
      return {
        month,
        eligible: drill?.eligible ?? 0,
        linked: drill?.linked ?? 0,
        actions: drill?.actions ?? 0,
        effective: drill?.effective ?? 0,
        simulated: simulatedMonths.get(month) ?? 0,
        interventionsPlanned: design.interventions.months[month]?.planned ?? 0,
        interventionsExecuted:
          design.interventions.months[month]?.executed ?? 0,
        trainingPlanned: design.training.months[month]?.planned ?? 0,
        trainingExecuted: design.training.months[month]?.executed ?? 0,
        performance: perf ? summarizePerformance([perf]) : emptyPerformance(),
      };
    });
    return {
      sites: Number(row.sites ?? 0),
      covered: Number(row.covered ?? 0),
      brigadeSites: Number(row.brigade_sites ?? 0),
      threats: Number(row.threats ?? 0),
      simulatedThreats: Number(row.simulated_threats ?? 0),
      interventions: {
        planned: design.interventions.planned,
        executed: design.interventions.executed,
      },
      training: {
        planned: design.training.planned,
        executed: design.training.executed,
      },
      performance: summarizePerformance(performanceRows.rows),
      months,
    };
  });
}
