import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';

export interface RecruitmentMetricsActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

interface ApplicationRow {
  id: string;
  status: string;
  applied_at: string;
  full_name: string;
  vacancy_id: string;
  vacancy_title: string;
  position_id: string | null;
  position_name: string | null;
  area_name: string | null;
  site_name: string | null;
}

interface DecisionRow {
  application_id: string;
  decided_at: string;
}

interface StageRow {
  application_id: string;
  stage_type: string | null;
  status: string;
}

interface InterviewRow {
  application_id: string;
  status: string;
}

const FUNNEL_STEPS = [
  { key: 'received', label: 'Recibidas', rank: 0 },
  { key: 'screening', label: 'Filtro', rank: 1 },
  { key: 'interview', label: 'Entrevista', rank: 2 },
  { key: 'tests', label: 'Pruebas', rank: 3 },
  { key: 'references', label: 'Referencias', rank: 4 },
  { key: 'offer', label: 'Propuesta', rank: 5 },
  { key: 'selected', label: 'Seleccionados', rank: 6 },
  { key: 'hired', label: 'Contratados', rank: 7 },
] as const;

const STATUS_RANK: Record<string, number> = {
  received: 0,
  screening: 1,
  interview: 2,
  tests: 3,
  references: 4,
  selected: 6,
  hired: 7,
  rejected: -1,
};

const STAGE_RANK: Record<string, number> = {
  screening: 1,
  interview: 2,
  tests: 3,
  references: 4,
  offer: 5,
  selected: 6,
};

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle]!;
  return Math.round(((sorted[middle - 1]! + sorted[middle]!) / 2) * 10) / 10;
}

function daysBetween(from: string, to: string): number | null {
  const start = Date.parse(from);
  const end = Date.parse(to);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.round(((end - start) / 86_400_000) * 10) / 10;
}

function monthKey(value: string): string {
  return value.slice(0, 7);
}

async function loadMetrics(
  client: PoolClient,
  actor: RecruitmentMetricsActor,
  filters: { from?: string; to?: string },
) {
  const params: unknown[] = [actor.tenantId];
  const where = [
    'a.tenant_id = $1',
    'a.deleted_at IS NULL',
  ];
  if (filters.from) {
    params.push(filters.from);
    where.push(`a.applied_at >= $${params.length}::date`);
  }
  if (filters.to) {
    params.push(filters.to);
    where.push(`a.applied_at < ($${params.length}::date + interval '1 day')`);
  }

  const applications = await client.query<ApplicationRow>(
    `SELECT a.id, a.status::text, a.applied_at::text,
            c.full_name, a.vacancy_id, v.title AS vacancy_title,
            rq.position_id, p.name AS position_name,
            ar.name AS area_name, s.name AS site_name
       FROM hr.applications a
       JOIN hr.candidates c ON c.id = a.candidate_id
       JOIN hr.vacancies v ON v.id = a.vacancy_id
       LEFT JOIN hr.job_requisitions rq ON rq.id = v.requisition_id
       LEFT JOIN core.positions p ON p.id = rq.position_id AND p.deleted_at IS NULL
       LEFT JOIN core.areas ar ON ar.id = rq.area_id AND ar.deleted_at IS NULL
       LEFT JOIN core.sites s ON s.id = rq.site_id AND s.deleted_at IS NULL
      WHERE ${where.join(' AND ')}
      ORDER BY a.applied_at DESC`,
    params,
  );

  const applicationIds = applications.rows.map((row) => row.id);
  const decisions = applicationIds.length
    ? await client.query<DecisionRow>(
        `SELECT application_id, decided_at::text
           FROM hr.selection_decisions
          WHERE tenant_id = $1
            AND decision = 'hire'
            AND application_id = ANY($2::uuid[])
          ORDER BY decided_at DESC`,
        [actor.tenantId, applicationIds],
      )
    : { rows: [] };

  const stages = applicationIds.length
    ? await client.query<StageRow>(
        `SELECT application_id, stage_type, status
           FROM hr.selection_stages
          WHERE tenant_id = $1
            AND application_id = ANY($2::uuid[])`,
        [actor.tenantId, applicationIds],
      )
    : { rows: [] };

  const interviews = applicationIds.length
    ? await client.query<InterviewRow>(
        `SELECT application_id, status
           FROM hr.selection_interviews
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND application_id = ANY($2::uuid[])`,
        [actor.tenantId, applicationIds],
      )
    : { rows: [] };

  const openVacancies = await client.query<{ count: number }>(
    `SELECT count(*)::int AS count
       FROM hr.vacancies
      WHERE tenant_id = $1 AND deleted_at IS NULL AND status = 'published'`,
    [actor.tenantId],
  );

  const decisionByApplication = new Map<string, string>();
  for (const decision of decisions.rows) {
    if (!decisionByApplication.has(decision.application_id)) {
      decisionByApplication.set(decision.application_id, decision.decided_at);
    }
  }

  const stageRanks = new Map<string, number>();
  for (const stage of stages.rows) {
    if (!stage.stage_type) continue;
    const rank = STAGE_RANK[stage.stage_type];
    if (rank === undefined) continue;
    stageRanks.set(
      stage.application_id,
      Math.max(stageRanks.get(stage.application_id) ?? 0, rank),
    );
  }

  const rankByApplication = new Map<string, number>();
  for (const application of applications.rows) {
    const baseRank = STATUS_RANK[application.status] ?? 0;
    rankByApplication.set(
      application.id,
      Math.max(baseRank, stageRanks.get(application.id) ?? 0),
    );
  }

  const total = applications.rows.length;
  const hired = applications.rows.filter((row) => row.status === 'hired');
  const rejected = applications.rows.filter((row) => row.status === 'rejected');
  const active = total - hired.length - rejected.length;

  const durations = hired
    .map((application) => {
      const decidedAt = decisionByApplication.get(application.id);
      return decidedAt ? daysBetween(application.applied_at, decidedAt) : null;
    })
    .filter((value): value is number => value !== null);

  const funnel: Array<{
    key: string;
    label: string;
    count: number;
    pct_of_total: number;
    conversion_from_previous: number;
  }> = [];
  let previousCount = total;
  for (let index = 0; index < FUNNEL_STEPS.length; index += 1) {
    const step = FUNNEL_STEPS[index]!;
    const count = applications.rows.filter(
      (application) => (rankByApplication.get(application.id) ?? 0) >= step.rank,
    ).length;
    funnel.push({
      key: step.key,
      label: step.label,
      count,
      pct_of_total: total === 0 ? 0 : Math.round((count / total) * 100),
      conversion_from_previous:
        index === 0
          ? 100
          : previousCount === 0
            ? 0
            : Math.round((count / previousCount) * 100),
    });
    previousCount = count;
  }

  const positionMap = new Map<
    string,
    { total: number; hired: number; rejected: number; durations: number[] }
  >();
  for (const application of applications.rows) {
    const key = application.position_name ?? 'Sin cargo';
    const entry = positionMap.get(key) ?? {
      total: 0,
      hired: 0,
      rejected: 0,
      durations: [],
    };
    entry.total += 1;
    if (application.status === 'hired') {
      entry.hired += 1;
      const decidedAt = decisionByApplication.get(application.id);
      const duration = decidedAt
        ? daysBetween(application.applied_at, decidedAt)
        : null;
      if (duration !== null) entry.durations.push(duration);
    }
    if (application.status === 'rejected') entry.rejected += 1;
    positionMap.set(key, entry);
  }

  const byPosition = [...positionMap.entries()]
    .map(([position, entry]) => ({
      position,
      applications: entry.total,
      hired: entry.hired,
      rejected: entry.rejected,
      conversion_pct:
        entry.total === 0 ? 0 : Math.round((entry.hired / entry.total) * 100),
      avg_days_to_hire: mean(entry.durations),
    }))
    .sort((a, b) => b.applications - a.applications || b.hired - a.hired);

  const monthApplications = new Map<string, number>();
  const monthHires = new Map<string, number>();
  for (const application of applications.rows) {
    const key = monthKey(application.applied_at);
    monthApplications.set(key, (monthApplications.get(key) ?? 0) + 1);
    if (application.status === 'hired') {
      const decidedAt = decisionByApplication.get(application.id);
      const hireKey = monthKey(decidedAt ?? application.applied_at);
      monthHires.set(hireKey, (monthHires.get(hireKey) ?? 0) + 1);
    }
  }
  const monthKeys = [...new Set([...monthApplications.keys(), ...monthHires.keys()])]
    .sort()
    .slice(-6);
  const byMonth = monthKeys.map((month) => ({
    month,
    applications: monthApplications.get(month) ?? 0,
    hires: monthHires.get(month) ?? 0,
  }));

  const interviewCounts = { scheduled: 0, completed: 0, canceled: 0, no_show: 0 };
  for (const interview of interviews.rows) {
    if (interview.status in interviewCounts) {
      interviewCounts[interview.status as keyof typeof interviewCounts] += 1;
    }
  }

  const recentHires = hired
    .map((application) => {
      const decidedAt = decisionByApplication.get(application.id) ?? null;
      return {
        application_id: application.id,
        full_name: application.full_name,
        position_name: application.position_name,
        vacancy_title: application.vacancy_title,
        site_name: application.site_name,
        applied_at: application.applied_at,
        hired_at: decidedAt,
        days_to_hire: decidedAt
          ? daysBetween(application.applied_at, decidedAt)
          : null,
      };
    })
    .sort((a, b) => (b.hired_at ?? '').localeCompare(a.hired_at ?? ''))
    .slice(0, 10);

  return {
    summary: {
      applications: total,
      active,
      hired: hired.length,
      rejected: rejected.length,
      conversion_rate: total === 0 ? 0 : Math.round((hired.length / total) * 100),
      avg_time_to_hire_days: mean(durations),
      median_time_to_hire_days: median(durations),
      min_time_to_hire_days: durations.length ? Math.min(...durations) : null,
      max_time_to_hire_days: durations.length ? Math.max(...durations) : null,
      open_vacancies: openVacancies.rows[0]?.count ?? 0,
    },
    funnel,
    by_position: byPosition,
    by_month: byMonth,
    interviews: interviewCounts,
    recent_hires: recentHires,
  };
}

export async function getRecruitmentMetrics(
  pool: Pool,
  actor: RecruitmentMetricsActor,
  filters: { from?: string; to?: string } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
      return loadMetrics(client, actor, filters);
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
