import type { Pool, PoolClient } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';

export interface CampaignActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

export interface MissionChecklistItem {
  key: string;
  label: string;
  completed: boolean;
}

export type MissionStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'not_applicable'
  | 'overdue';

export interface CampaignMission {
  id: string;
  code: string;
  period_year: number;
  period_month: number;
  stage: string;
  category: string;
  target_type: string;
  target_value: string | null;
  title: string;
  description: string | null;
  standard_codes: string[];
  action_path: string | null;
  icon: string | null;
  status: MissionStatus;
  progress: number;
  target_count: number;
  completed_count: number;
  xp: number;
  due_date: string | null;
  completed_at: string | null;
  notes: string | null;
  evidence_path: string | null;
  evidence_name: string | null;
  metadata: Record<string, unknown>;
}

export interface CampaignProgress {
  xp: number;
  level: number;
  level_label: string;
  next_level_xp: number | null;
  streak: number;
  badges: string[];
}

export interface CampaignSummary {
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  percent: number;
}

export interface CampaignInspectionRound {
  missions: CampaignMission[];
  total: number;
  completed: number;
  percent: number;
}

export interface CampaignResponse {
  year: number;
  month: number;
  progress: CampaignProgress;
  summary: CampaignSummary;
  onboarding: CampaignMission[];
  monthly: CampaignMission[];
  inspection_round: CampaignInspectionRound;
  next_mission: CampaignMission | null;
}

interface MissionRow {
  id: string;
  template_code: string;
  period_year: number;
  period_month: number;
  stage: string;
  category: string;
  target_type: string;
  target_value: string | null;
  title: string;
  description: string | null;
  standard_codes: string[] | null;
  action_path: string | null;
  icon: string | null;
  status: MissionStatus;
  progress: number;
  target_count: number;
  completed_count: number;
  xp: number;
  due_date: string | null;
  completed_at: Date | null;
  notes: string | null;
  evidence_path: string | null;
  evidence_name: string | null;
  metadata: Record<string, unknown> | null;
}

const LEVELS = [
  { min: 0, label: 'Cimientos' },
  { min: 100, label: 'Prevención' },
  { min: 250, label: 'Cultura' },
  { min: 500, label: 'Gestión' },
  { min: 1000, label: 'Excelencia' },
];

export function levelForXp(xp: number): number {
  let level = 1;
  for (const item of LEVELS) {
    if (xp >= item.min) level = LEVELS.indexOf(item) + 1;
  }
  return level;
}

export function levelLabel(level: number): string {
  return (
    LEVELS[Math.max(0, Math.min(LEVELS.length - 1, level - 1))]?.label ??
    'Cimientos'
  );
}

function nextLevelXp(xp: number): number | null {
  const next = LEVELS.find((item) => item.min > xp);
  return next ? next.min : null;
}

function monthBounds(year: number, month: number) {
  const start = new Date(Date.UTC(year, month - 1, 1))
    .toISOString()
    .slice(0, 10);
  const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return { start, end };
}

function dateOnly(value: Date | string | null): string | null {
  if (!value) return null;
  return value instanceof Date
    ? value.toISOString().slice(0, 10)
    : value.slice(0, 10);
}

function periodKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

function previousPeriod(year: number, month: number): string {
  const date = new Date(Date.UTC(year, month - 2, 1));
  return periodKey(date.getUTCFullYear(), date.getUTCMonth() + 1);
}

function mapMission(row: MissionRow): CampaignMission {
  return {
    id: row.id,
    code: row.template_code,
    period_year: row.period_year,
    period_month: row.period_month,
    stage: row.stage,
    category: row.category,
    target_type: row.target_type,
    target_value: row.target_value,
    title: row.title,
    description: row.description,
    standard_codes: row.standard_codes ?? [],
    action_path: row.action_path,
    icon: row.icon,
    status: row.status,
    progress: row.progress,
    target_count: row.target_count,
    completed_count: row.completed_count,
    xp: row.xp,
    due_date: dateOnly(row.due_date),
    completed_at: row.completed_at ? row.completed_at.toISOString() : null,
    notes: row.notes,
    evidence_path: row.evidence_path,
    evidence_name: row.evidence_name,
    metadata: row.metadata ?? {},
  };
}

async function ctx(client: PoolClient, actor: CampaignActor) {
  await setTenantContext(client, actor.tenantId, actor.userId, actor.requestId);
}

async function ensureMissions(
  client: PoolClient,
  actor: CampaignActor,
  year: number,
  month: number,
) {
  const onboardingDue = new Date(Date.now() + 30 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  await client.query(
    `INSERT INTO sst.missions
       (tenant_id, template_code, period_year, period_month, stage, category,
        target_type, target_value, title, description, standard_codes,
        action_path, icon, status, xp, due_date)
     SELECT $1, t.code, 0, 0, t.stage, t.category,
            t.target_type, t.target_value, t.title, t.description, t.standard_codes,
            t.action_path, t.icon, 'pending', t.xp, $2::date
       FROM sst.mission_templates t
      WHERE t.stage = 'onboarding' AND t.is_active
     ON CONFLICT (tenant_id, template_code, period_year, period_month)
     DO NOTHING`,
    [actor.tenantId, onboardingDue],
  );

  const { end } = monthBounds(year, month);
  await client.query(
    `INSERT INTO sst.missions
       (tenant_id, template_code, period_year, period_month, stage, category,
        target_type, target_value, title, description, standard_codes,
        action_path, icon, status, xp, due_date)
     SELECT $1, t.code, $2, $3, t.stage, t.category,
            t.target_type, t.target_value, t.title, t.description, t.standard_codes,
            t.action_path, t.icon, 'pending', t.xp, $4::date
       FROM sst.mission_templates t
      WHERE t.stage = 'monthly' AND t.recurrence = 'monthly' AND t.is_active
     ON CONFLICT (tenant_id, template_code, period_year, period_month)
     DO NOTHING`,
    [actor.tenantId, year, month, end],
  );
}

async function loadMissions(
  client: PoolClient,
  actor: CampaignActor,
  year: number,
  month: number,
): Promise<CampaignMission[]> {
  const result = await client.query<MissionRow>(
    `SELECT id, template_code, period_year, period_month, stage, category,
            target_type, target_value, title, description, standard_codes,
            action_path, icon, status, progress, target_count, completed_count,
            xp, due_date::text AS due_date, completed_at, notes, evidence_path,
            evidence_name, metadata
       FROM sst.missions
      WHERE tenant_id = $1
        AND (
          (stage = 'onboarding' AND period_year = 0 AND period_month = 0)
          OR (period_year = $2 AND period_month = $3)
        )
      ORDER BY
        CASE WHEN stage = 'onboarding' THEN 0 ELSE 1 END,
        CASE WHEN category = 'inspection' THEN 0 ELSE 1 END,
        due_date NULLS LAST,
        title`,
    [actor.tenantId, year, month],
  );
  return result.rows.map(mapMission);
}

async function computeAllTargets(
  client: PoolClient,
  tenantId: string,
  missionIds: string[],
  year: number,
  month: number,
): Promise<Map<string, { target: number; completed: number }>> {
  if (missionIds.length === 0) return new Map();
  const { start, end } = monthBounds(year, month);
  const result = await client.query<{
    id: string;
    target: number;
    completed: number;
  }>(
    `WITH target_missions AS (
       SELECT id, target_type, target_value
         FROM sst.missions
        WHERE tenant_id = $1
          AND id = ANY($2::uuid[])
          AND target_type <> 'manual'
     ), equipment_counts AS (
       SELECT tm.id,
              count(DISTINCT e.id)::int AS target,
              count(DISTINCT e.id) FILTER (WHERE ev.id IS NOT NULL)::int AS completed
         FROM target_missions tm
         LEFT JOIN sst.equipment e
           ON tm.target_type = 'equipment_category'
          AND e.tenant_id = $1
          AND e.deleted_at IS NULL
          AND e.status = 'active'
          AND EXISTS (
            SELECT 1
              FROM unnest(string_to_array(coalesce(tm.target_value, ''), '|')) AS p(value)
             WHERE lower(e.name) LIKE '%' || lower(btrim(p.value)) || '%'
                OR lower(coalesce(e.category, '')) LIKE '%' || lower(btrim(p.value)) || '%'
          )
         LEFT JOIN sst.equipment_events ev
           ON ev.equipment_id = e.id
          AND ev.tenant_id = $1
          AND ev.kind = 'inspection'
          AND ev.deleted_at IS NULL
          AND ev.event_date BETWEEN $3::date AND $4::date
        WHERE tm.target_type = 'equipment_category'
        GROUP BY tm.id
     ), area_counts AS (
       SELECT tm.id,
              (
                SELECT count(*)::int FROM core.areas a
                 WHERE a.tenant_id = $1 AND a.deleted_at IS NULL
              ) AS target,
              (
                SELECT count(DISTINCT c.area_id)::int
                  FROM sst.area_characterizations c
                  JOIN core.areas a
                    ON a.id = c.area_id
                   AND a.tenant_id = $1
                   AND a.deleted_at IS NULL
                 WHERE c.tenant_id = $1
                   AND c.deleted_at IS NULL
                   AND c.last_inspection_at BETWEEN $3::date AND $4::date
              ) AS completed
         FROM target_missions tm
        WHERE tm.target_type = 'area_inspection'
     ), affiliation_counts AS (
       SELECT tm.id,
              (
                SELECT count(*)::int FROM hr.employees e
                 WHERE e.tenant_id = $1
                   AND e.deleted_at IS NULL
                   AND e.employment_status::text NOT IN ('terminated', 'inactive')
              ) AS target,
              (
                SELECT count(*)::int
                  FROM (
                    SELECT e.id,
                           bool_or(a.status = 'active') AS has_active,
                           bool_or(a.status IN ('scheduled', 'pending_disaffiliation', 'rejected')) AS has_pending
                      FROM hr.employees e
                      LEFT JOIN hr.social_security_affiliations a
                        ON a.employee_id = e.id
                       AND a.tenant_id = $1
                       AND a.deleted_at IS NULL
                     WHERE e.tenant_id = $1
                       AND e.deleted_at IS NULL
                       AND e.employment_status::text NOT IN ('terminated', 'inactive')
                     GROUP BY e.id
                  ) s
                 WHERE s.has_active AND NOT coalesce(s.has_pending, false)
              ) AS completed
         FROM target_missions tm
        WHERE tm.target_type = 'affiliations'
     ), simple_counts AS (
       SELECT tm.id, 1 AS target,
              CASE tm.target_type
                WHEN 'tenant_profile' THEN (
                  SELECT CASE WHEN display_name IS NOT NULL
                              AND legal_name IS NOT NULL
                              AND tax_id IS NOT NULL
                         THEN 1 ELSE 0 END
                    FROM core.tenants WHERE id = $1
                )
                WHEN 'employees' THEN (
                  SELECT CASE WHEN count(*) > 0 THEN 1 ELSE 0 END
                    FROM hr.employees
                   WHERE tenant_id = $1 AND deleted_at IS NULL
                     AND employment_status::text NOT IN ('terminated', 'inactive')
                )
                WHEN 'responsible' THEN (
                  SELECT CASE WHEN count(*) > 0 THEN 1 ELSE 0 END
                    FROM sst.responsibility_assignments
                   WHERE tenant_id = $1 AND audience = 'sst_responsible'
                     AND status = 'active' AND deleted_at IS NULL
                )
                WHEN 'policy' THEN (
                  SELECT CASE WHEN count(*) > 0 THEN 1 ELSE 0 END
                    FROM sst.standard_records
                   WHERE tenant_id = $1 AND standard_code = '2.1.1'
                     AND status IN ('complete', 'verified') AND deleted_at IS NULL
                )
                WHEN 'committees' THEN (
                  SELECT CASE WHEN count(*) > 0 THEN 1 ELSE 0 END
                    FROM sst.committees
                   WHERE tenant_id = $1 AND deleted_at IS NULL
                     AND year = EXTRACT(YEAR FROM CURRENT_DATE)
                )
                WHEN 'risk' THEN (
                  SELECT CASE WHEN count(*) > 0 THEN 1 ELSE 0 END
                    FROM sst.risk_assessments
                   WHERE tenant_id = $1 AND deleted_at IS NULL
                )
                WHEN 'emo' THEN (
                  SELECT CASE WHEN count(*) > 0 THEN 1 ELSE 0 END
                    FROM sst.occupational_exams
                   WHERE tenant_id = $1 AND deleted_at IS NULL
                )
                WHEN 'epp' THEN (
                  SELECT CASE WHEN count(*) > 0 THEN 1 ELSE 0 END
                    FROM sst.epp_deliveries WHERE tenant_id = $1
                )
                ELSE 0
              END AS completed
         FROM target_missions tm
        WHERE tm.target_type IN (
          'tenant_profile', 'employees', 'responsible', 'policy',
          'committees', 'risk', 'emo', 'epp'
        )
     )
     SELECT id, target, completed FROM equipment_counts
     UNION ALL SELECT id, target, completed FROM area_counts
     UNION ALL SELECT id, target, completed FROM affiliation_counts
     UNION ALL SELECT id, target, completed FROM simple_counts`,
    [tenantId, missionIds, start, end],
  );
  return new Map(
    result.rows.map((row) => [
      row.id,
      { target: Number(row.target ?? 0), completed: Number(row.completed ?? 0) },
    ]),
  );
}

async function addBadge(
  client: PoolClient,
  tenantId: string,
  badge: string,
) {
  await client.query(
    `UPDATE sst.mission_progress
        SET badges = CASE
              WHEN badges ? $2 THEN badges
              ELSE badges || to_jsonb($2::text)
            END,
            updated_at = now()
      WHERE tenant_id = $1`,
    [tenantId, badge],
  );
}

async function awardMission(
  client: PoolClient,
  actor: CampaignActor,
  mission: CampaignMission,
  year: number,
  month: number,
  options: { grantXp?: boolean } = {},
) {
  const grantXp = options.grantXp ?? true;
  if (grantXp) {
    const progressResult = await client.query<{
      xp: number;
      level: number;
      streak: number;
      last_completed_period: string | null;
    }>(
      `INSERT INTO sst.mission_progress (tenant_id, xp, level, streak, badges)
       VALUES ($1, 0, 1, 0, '[]'::jsonb)
       ON CONFLICT (tenant_id) DO UPDATE
         SET updated_at = sst.mission_progress.updated_at
       RETURNING xp, level, streak, last_completed_period`,
      [actor.tenantId],
    );
    const before = progressResult.rows[0]!;
    const previousXp = Number(before.xp ?? 0);
    const newXp = previousXp + mission.xp;
    const newLevel = levelForXp(newXp);

    await client.query(
      `UPDATE sst.mission_progress
          SET xp = $2, level = $3, updated_at = now()
        WHERE tenant_id = $1`,
      [actor.tenantId, newXp, newLevel],
    );

    if (previousXp === 0) {
      await addBadge(client, actor.tenantId, 'first_mission');
    }
    if (newLevel >= 3) {
      await addBadge(client, actor.tenantId, 'level_3');
    }
  }

  const pendingOnboarding = await client.query<{ count: string }>(
    `SELECT count(*)::text AS count FROM sst.missions
      WHERE tenant_id = $1 AND stage = 'onboarding'
        AND status NOT IN ('completed', 'not_applicable')`,
    [actor.tenantId],
  );
  if (Number(pendingOnboarding.rows[0]?.count ?? 0) === 0) {
    await addBadge(client, actor.tenantId, 'onboarding_complete');
  }

  const monthlyScope = mission.stage === 'monthly' && year > 0 && month > 0;

  if (monthlyScope && mission.category === 'inspection') {
    const inspectionState = await client.query<{
      pending: string;
      completed: string;
    }>(
      `SELECT count(*) FILTER (
                WHERE status NOT IN ('completed', 'not_applicable')
              )::text AS pending,
              count(*) FILTER (WHERE status = 'completed')::text AS completed
         FROM sst.missions
        WHERE tenant_id = $1 AND period_year = $2 AND period_month = $3
          AND category = 'inspection'`,
      [actor.tenantId, year, month],
    );
    const pending = Number(inspectionState.rows[0]?.pending ?? 0);
    const completed = Number(inspectionState.rows[0]?.completed ?? 0);
    if (pending === 0 && completed > 0) {
      await addBadge(client, actor.tenantId, 'inspection_round');
      const current = periodKey(year, month);
      const previous = previousPeriod(year, month);
      const streakResult = await client.query<{
        streak: number;
        last_completed_period: string | null;
      }>(
        `SELECT streak, last_completed_period
           FROM sst.mission_progress WHERE tenant_id = $1`,
        [actor.tenantId],
      );
      const streakRow = streakResult.rows[0];
      if (streakRow && streakRow.last_completed_period !== current) {
        const nextStreak =
          streakRow.last_completed_period === previous
            ? Number(streakRow.streak ?? 0) + 1
            : 1;
        await client.query(
          `UPDATE sst.mission_progress
              SET streak = $2, last_completed_period = $3, updated_at = now()
            WHERE tenant_id = $1`,
          [actor.tenantId, nextStreak, current],
        );
      }
    }
  }

  if (monthlyScope) {
    const monthlyPending = await client.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM sst.missions
        WHERE tenant_id = $1 AND period_year = $2 AND period_month = $3
          AND stage = 'monthly'
          AND status NOT IN ('completed', 'not_applicable')`,
      [actor.tenantId, year, month],
    );
    if (Number(monthlyPending.rows[0]?.count ?? 0) === 0) {
      await addBadge(client, actor.tenantId, 'monthly_complete');
    }
  }
}

async function markMissionCompleted(
  client: PoolClient,
  actor: CampaignActor,
  mission: CampaignMission,
  year: number,
  month: number,
  input: {
    notes?: string | null;
    evidence_path?: string | null;
    evidence_name?: string | null;
    checklist?: MissionChecklistItem[];
  } = {},
) {
  if (mission.status === 'completed') return;
  const result = await client.query(
    `UPDATE sst.missions
        SET status = 'completed',
            progress = 100,
            completed_count = GREATEST(target_count, completed_count, 1),
            completed_at = now(),
            completed_by = $2,
            notes = COALESCE($3, notes),
            evidence_path = COALESCE($4, evidence_path),
            evidence_name = COALESCE($5, evidence_name),
            metadata = CASE
              WHEN $7::jsonb IS NULL THEN metadata
              ELSE metadata || jsonb_build_object('checklist', $7::jsonb)
            END,
            updated_at = now()
      WHERE id = $1 AND tenant_id = $6 AND status <> 'completed'
      RETURNING id`,
    [
      mission.id,
      actor.userId,
      input.notes ?? null,
      input.evidence_path ?? null,
      input.evidence_name ?? null,
      actor.tenantId,
      input.checklist ? JSON.stringify(input.checklist) : null,
    ],
  );
  if (result.rowCount === 0) return;
  await awardMission(client, actor, mission, year, month);
}

async function refreshAutoMissions(
  client: PoolClient,
  actor: CampaignActor,
  missions: CampaignMission[],
  year: number,
  month: number,
) {
  const today = new Date().toISOString().slice(0, 10);
  const open = missions.filter(
    (mission) => !['completed', 'not_applicable'].includes(mission.status),
  );
  if (open.length === 0) return;
  const automatic = open.filter(
    (mission) => mission.target_type !== 'manual',
  );
  const computed =
    automatic.length > 0
      ? await computeAllTargets(
          client,
          actor.tenantId,
          automatic.map((mission) => mission.id),
          year,
          month,
        )
      : new Map<string, { target: number; completed: number }>();

  if (automatic.length > 0) {
    const ids = automatic.map((mission) => mission.id);
    const targets = automatic.map(
      (mission) => computed.get(mission.id)?.target ?? 0,
    );
    const completed = automatic.map(
      (mission) => computed.get(mission.id)?.completed ?? 0,
    );
    await client.query(
      `UPDATE sst.missions m
          SET target_count = v.target,
              completed_count = v.completed,
              progress = CASE
                WHEN v.target > 0
                THEN least(100, round((v.completed::numeric / v.target) * 100))::int
                ELSE 0
              END,
              status = CASE
                WHEN v.target > 0 AND v.completed >= v.target THEN 'in_progress'
                WHEN m.due_date IS NOT NULL AND m.due_date < $2::date THEN 'overdue'
                WHEN v.completed > 0 THEN 'in_progress'
                ELSE 'pending'
              END,
              metadata = m.metadata || jsonb_build_object('empty', v.target = 0),
              updated_at = now()
         FROM unnest($3::uuid[], $4::int[], $5::int[])
              AS v(id, target, completed)
        WHERE m.id = v.id
          AND m.tenant_id = $1
          AND m.status NOT IN ('completed', 'not_applicable')`,
      [actor.tenantId, today, ids, targets, completed],
    );

    for (const mission of automatic) {
      const value = computed.get(mission.id);
      if (value && value.target > 0 && value.completed >= value.target) {
        await markMissionCompleted(client, actor, mission, year, month);
      }
    }
  }

  const manual = open.filter((mission) => mission.target_type === 'manual');
  if (manual.length > 0) {
    await client.query(
      `UPDATE sst.missions
          SET status = 'overdue', updated_at = now()
        WHERE tenant_id = $1
          AND id = ANY($3::uuid[])
          AND status IN ('pending', 'in_progress')
          AND due_date IS NOT NULL
          AND due_date < $2::date`,
      [actor.tenantId, today, manual.map((mission) => mission.id)],
    );
  }
}

function summarize(missions: CampaignMission[]): CampaignSummary {
  const completed = missions.filter((mission) =>
    ['completed', 'not_applicable'].includes(mission.status),
  ).length;
  const overdue = missions.filter(
    (mission) => mission.status === 'overdue',
  ).length;
  const total = missions.length;
  return {
    total,
    completed,
    pending: total - completed,
    overdue,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
  };
}

export async function getCampaign(
  pool: Pool,
  actor: CampaignActor,
  input: { year?: number; month?: number } = {},
): Promise<CampaignResponse> {
  const now = new Date();
  const year = input.year ?? now.getUTCFullYear();
  const month = input.month ?? now.getUTCMonth() + 1;
  const isCurrentPeriod =
    year === now.getUTCFullYear() && month === now.getUTCMonth() + 1;
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const permission = await client.query<{ allowed: boolean }>(
        'SELECT app.has_permission($1) AS allowed',
        ['sst.manage'],
      );
      const canManage = Boolean(permission.rows[0]?.allowed);
      let missions: CampaignMission[];
      if (canManage && isCurrentPeriod) {
        await ensureMissions(client, actor, year, month);
        missions = await loadMissions(client, actor, year, month);
        await refreshAutoMissions(client, actor, missions, year, month);
        missions = await loadMissions(client, actor, year, month);
      } else {
        missions = await loadMissions(client, actor, year, month);
      }

      let row: {
        xp: number;
        level: number;
        streak: number;
        badges: string[];
      };
      if (canManage) {
        const progressResult = await client.query<{
          xp: number;
          level: number;
          streak: number;
          badges: string[];
        }>(
          `INSERT INTO sst.mission_progress (tenant_id, xp, level, streak, badges)
           VALUES ($1, 0, 1, 0, '[]'::jsonb)
           ON CONFLICT (tenant_id) DO UPDATE SET updated_at = now()
           RETURNING xp, level, streak, badges`,
          [actor.tenantId],
        );
        row = progressResult.rows[0]!;
      } else {
        const progressResult = await client.query<{
          xp: number;
          level: number;
          streak: number;
          badges: string[];
        }>(
          `SELECT xp, level, streak, badges
             FROM sst.mission_progress WHERE tenant_id = $1`,
          [actor.tenantId],
        );
        row = progressResult.rows[0] ?? {
          xp: 0,
          level: 1,
          streak: 0,
          badges: [],
        };
      }
      const xp = Number(row.xp ?? 0);
      const level = Number(row.level ?? 1);
      const inspectionMissions = missions.filter(
        (mission) => mission.category === 'inspection',
      );
      const inspectionCompleted = inspectionMissions.filter((mission) =>
        ['completed', 'not_applicable'].includes(mission.status),
      ).length;
      const onboarding = missions.filter(
        (mission) => mission.stage === 'onboarding',
      );
      const monthly = missions.filter(
        (mission) => mission.stage === 'monthly',
      );
      const nextMission =
        missions
          .filter((mission) =>
            ['pending', 'in_progress', 'overdue'].includes(mission.status),
          )
          .sort((a, b) => {
            if (a.status === 'overdue' && b.status !== 'overdue') return -1;
            if (b.status === 'overdue' && a.status !== 'overdue') return 1;
            const stageA = a.stage === 'onboarding' ? 0 : 1;
            const stageB = b.stage === 'onboarding' ? 0 : 1;
            if (stageA !== stageB) return stageA - stageB;
            const emptyA =
              a.target_type !== 'manual' && a.target_count === 0 ? 1 : 0;
            const emptyB =
              b.target_type !== 'manual' && b.target_count === 0 ? 1 : 0;
            if (emptyA !== emptyB) return emptyA - emptyB;
            const inspectionA = a.category === 'inspection' ? 0 : 1;
            const inspectionB = b.category === 'inspection' ? 0 : 1;
            if (inspectionA !== inspectionB) return inspectionA - inspectionB;
            return (a.due_date ?? '').localeCompare(b.due_date ?? '');
          })[0] ?? null;

      return {
        year,
        month,
        progress: {
          xp,
          level,
          level_label: levelLabel(level),
          next_level_xp: nextLevelXp(xp),
          streak: Number(row.streak ?? 0),
          badges: Array.isArray(row.badges) ? row.badges : [],
        },
        summary: summarize(missions),
        onboarding,
        monthly,
        inspection_round: {
          missions: inspectionMissions,
          total: inspectionMissions.length,
          completed: inspectionCompleted,
          percent:
            inspectionMissions.length > 0
              ? Math.round(
                  (inspectionCompleted / inspectionMissions.length) * 100,
                )
              : 0,
        },
        next_mission: nextMission,
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function completeMission(
  pool: Pool,
  actor: CampaignActor,
  id: string,
  input: {
    year?: number;
    month?: number;
    notes?: string | null;
    evidence_path?: string | null;
    evidence_name?: string | null;
    checklist?: MissionChecklistItem[];
  } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const result = await client.query<MissionRow>(
        `SELECT id, template_code, period_year, period_month, stage, category,
                target_type, target_value, title, description, standard_codes,
                action_path, icon, status, progress, target_count, completed_count,
                xp, due_date::text AS due_date, completed_at, notes, evidence_path,
                evidence_name, metadata
           FROM sst.missions
          WHERE id = $1 AND tenant_id = $2
          FOR UPDATE`,
        [id, actor.tenantId],
      );
      const row = result.rows[0];
      if (!row) {
        throw new AppError('not_found', 'La misión no existe', 404);
      }
      const mission = mapMission(row);
      if (mission.status === 'completed') {
        return { id, status: 'completed' };
      }
      if (mission.target_type !== 'manual') {
        throw new AppError(
          'unprocessable_entity',
          'Esta misión se completa automáticamente cuando el módulo tiene el registro. Abre el módulo y registra la evidencia.',
          422,
        );
      }
      const notes = input.notes?.trim() ?? '';
      if (notes.length < 5 && !input.evidence_path) {
        throw new AppError(
          'unprocessable_entity',
          'Registra una nota de cierre o adjunta una evidencia para completar la misión.',
          422,
        );
      }
      const checklist = input.checklist ?? [];
      if (mission.stage === 'monthly' && mission.category !== 'inspection') {
        if (checklist.length < 3) {
          throw new AppError(
            'unprocessable_entity',
            'Completa el checklist de la actividad mensual antes de cerrarla.',
            422,
          );
        }
        if (checklist.some((item) => !item.completed)) {
          throw new AppError(
            'unprocessable_entity',
            'Marca todos los puntos del checklist para cerrar la actividad.',
            422,
          );
        }
      }
      await markMissionCompleted(
        client,
        actor,
        mission,
        mission.period_year,
        mission.period_month,
        input,
      );
      return { id, status: 'completed' };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

export async function skipMission(
  pool: Pool,
  actor: CampaignActor,
  id: string,
  input: { reason?: string | null } = {},
) {
  try {
    return await withTransaction(pool, async (client) => {
      await ctx(client, actor);
      const found = await client.query<MissionRow>(
        `SELECT id, template_code, period_year, period_month, stage, category,
                target_type, target_value, title, description, standard_codes,
                action_path, icon, status, progress, target_count, completed_count,
                xp, due_date::text AS due_date, completed_at, notes, evidence_path,
                evidence_name, metadata
           FROM sst.missions
          WHERE id = $1 AND tenant_id = $2
          FOR UPDATE`,
        [id, actor.tenantId],
      );
      const row = found.rows[0];
      if (!row) {
        throw new AppError('not_found', 'La misión no existe', 404);
      }
      const mission = mapMission(row);
      if (mission.status === 'completed') {
        throw new AppError(
          'conflict',
          'La misión ya está completada; no se puede marcar como no aplica.',
          409,
        );
      }
      if (mission.category !== 'inspection') {
        throw new AppError(
          'unprocessable_entity',
          'Solo las inspecciones sin elementos se pueden marcar como no aplica.',
          422,
        );
      }
      const reason = input.reason?.trim() ?? '';
      if (reason.length < 5) {
        throw new AppError(
          'unprocessable_entity',
          'Explica por qué la inspección no aplica (mínimo 5 caracteres).',
          422,
        );
      }
      const computed = await computeAllTargets(
        client,
        actor.tenantId,
        [mission.id],
        mission.period_year,
        mission.period_month,
      );
      const target = computed.get(mission.id)?.target ?? 0;
      if (target > 0) {
        throw new AppError(
          'unprocessable_entity',
          `La ronda tiene ${target} elemento(s) registrado(s). Inspecciónalos en el módulo; no se puede omitir.`,
          422,
        );
      }
      await client.query(
        `UPDATE sst.missions
            SET status = 'not_applicable',
                progress = 100,
                notes = $3,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2`,
        [id, actor.tenantId, reason],
      );
      await awardMission(
        client,
        actor,
        mission,
        mission.period_year,
        mission.period_month,
        { grantXp: false },
      );
      return { id, status: 'not_applicable' };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}

