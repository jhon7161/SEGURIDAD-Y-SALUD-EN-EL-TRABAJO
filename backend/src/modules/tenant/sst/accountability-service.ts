import type { Pool } from 'pg';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import {
  loadResourceBudgetSources,
  resourceBudgetPayload,
  resourceBudgetView,
} from './resource-budget.js';
import { resolveSstYear } from './year.js';

export interface AccountabilityActor {
  tenantId: string;
  userId: string;
  requestId: string;
}

interface AbsenceMonthRow {
  month: string;
  shift_workers: number;
  scheduled_days: number;
  total_hours: number;
  absences: number;
  approved_incapacities: number;
  approved_incapacity_days: number;
  common_incapacity_days: number;
  work_incapacity_days: number;
  pending_incapacities: number;
  approved_other_absence_days: number;
}

type AtelType = 'AT' | 'EL' | 'Incidente';

interface AtelRecordRow {
  id: string;
  title: string;
  start_date: string | null;
  status: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

interface AtelEvent {
  id: string;
  type: AtelType;
  title: string;
  date: string;
  year: number;
  month: string;
  worker: string;
  diagnosis: string;
  severity: string;
  lost_days: number;
  charged_days: number;
  fatal: boolean;
  case_status: string;
  closed_date: string | null;
  status: string;
}

function metadataText(
  metadata: Record<string, unknown> | null | undefined,
  key: string,
): string {
  const value = metadata?.[key];
  return typeof value === 'string' ? value.trim() : '';
}

function metadataNumber(
  metadata: Record<string, unknown> | null | undefined,
  key: string,
): number {
  const value = metadata?.[key];
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, value);
  if (typeof value === 'string') {
    const parsed = Number(value.replace(',', '.'));
    return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
  }
  return 0;
}

function classifyAtel(record: AtelRecordRow): AtelType | null {
  const typed = metadataText(record.metadata, 'event_type');
  if (typed === 'AT' || typed === 'EL' || typed === 'Incidente') return typed;
  const title = record.title.trim().toLowerCase();
  if (/^(inc|incidente)\b/.test(title)) return 'Incidente';
  if (/^(el|enfermedad)\b/.test(title)) return 'EL';
  if (/^(at|accidente)\b/.test(title)) return 'AT';
  if (/furat/.test(title)) return 'AT';
  if (/furel/.test(title)) return 'EL';
  if (/enfermedad laboral/.test(title)) return 'EL';
  if (/accidente de trabajo/.test(title)) return 'AT';
  return null;
}

export function toAtelEvent(record: AtelRecordRow): AtelEvent | null {
  const type = classifyAtel(record);
  if (!type) return null;
  const date = record.start_date ?? record.created_at.slice(0, 10);
  const year = Number(date.slice(0, 4));
  if (!Number.isFinite(year)) return null;
  const severity = metadataText(record.metadata, 'severity');
  const closedDate = metadataText(record.metadata, 'closed_date') || null;
  return {
    id: record.id,
    type,
    title: record.title,
    date,
    year,
    month: date.slice(0, 7),
    worker:
      metadataText(record.metadata, 'worker_name') ||
      metadataText(record.metadata, 'worker') ||
      'Trabajador sin asignar',
    diagnosis: metadataText(record.metadata, 'diagnosis'),
    severity,
    lost_days: metadataNumber(record.metadata, 'lost_days'),
    charged_days: metadataNumber(record.metadata, 'charged_days'),
    fatal: /^(?:mortal|fatal|fallecid[oa]|fallecimiento|muerte|muert[oa]|accidente mortal|at mortal)$/i.test(severity),
    case_status: metadataText(record.metadata, 'case_status').toLowerCase(),
    closed_date: closedDate,
    status: record.status,
  };
}

export function isPrevalentInYear(event: AtelEvent, year: number): boolean {
  if (event.type !== 'EL' || event.year > year) return false;
  if (event.closed_date) {
    const closedYear = Number(event.closed_date.slice(0, 4));
    if (Number.isFinite(closedYear) && closedYear < year) return false;
  }
  if (
    !event.closed_date && event.year < year &&
    ['closed', 'cerrado', 'resuelto', 'curado', 'archivado'].includes(
      event.case_status,
    )
  ) {
    return false;
  }
  return true;
}

function percent(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 10000) / 100;
}

function perHundredThousand(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 100000 * 100) / 100;
}

function monthKeys(year: number): string[] {
  return Array.from({ length: 12 }, (_, index) =>
    `${year}-${String(index + 1).padStart(2, '0')}`,
  );
}

function parseTrainingProgram(
  payload: Record<string, unknown> | null,
  year: number,
) {
  const rows = Array.isArray(payload?.matrix_rows)
    ? (payload!.matrix_rows as Array<Record<string, unknown>>)
    : [];
  let total = 0;
  let executed = 0;
  let programmed = 0;
  let cancelled = 0;
  const byMonth: Record<string, number> = {};
  for (const row of rows) {
    const cells =
      row && typeof row.cells === 'object' && row.cells !== null
        ? (row.cells as Record<string, unknown>)
        : {};
    const activity = String(cells.activity ?? '').trim();
    const topic = String(cells.topic ?? '').trim();
    if (!activity && !topic) continue;
    total += 1;
    const status = String(cells.status ?? '');
    if (status === 'Ejecutada') {
      executed += 1;
      const date = String(cells.scheduled_date ?? '');
      if (date.startsWith(`${year}-`)) {
        const month = date.slice(0, 7);
        byMonth[month] = (byMonth[month] ?? 0) + 1;
      }
    } else if (status === 'Cancelada') {
      cancelled += 1;
    } else if (status === 'Programada' || status === 'Reprogramada') {
      programmed += 1;
    }
  }
  return { total, executed, programmed, cancelled, byMonth };
}

export async function getAccountability(
  pool: Pool,
  actor: AccountabilityActor,
  yearInput?: number,
) {
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const year = await resolveSstYear(client, actor.tenantId, yearInput);

      const absenceMonths = await client.query<AbsenceMonthRow>(
        `SELECT * FROM app.sst_monthly_absence_summary($1, $2)`,
        [actor.tenantId, year],
      );
      const absenceTotals = await client.query<{
        approved_incapacities: number;
        approved_incapacity_days: number;
        common_incapacity_days: number;
        work_incapacity_days: number;
        pending_incapacities: number;
        approved_other_absence_days: number;
      }>(`SELECT * FROM app.sst_absence_totals($1, $2)`, [
        actor.tenantId,
        year,
      ]);
      const activeWorkers = await client.query<{ count: number }>(
        `SELECT app.sst_active_worker_count($1, $2) AS count`,
        [actor.tenantId, year],
      );

      const assessment = await client.query<{
        compliance_pct: number;
        rating: string | null;
        worker_count: number;
        independent_worker_count: number;
        cooperative_worker_count: number;
        student_worker_count: number;
        mission_worker_count: number;
        contractor_worker_count: number;
        status: string;
        finalized_at: string | null;
        total: number;
        compliant: number;
        partial: number;
        non_compliant: number;
        pending: number;
        auto: number;
      }>(
        `SELECT a.compliance_pct::float8,
                a.rating::text,
                a.worker_count,
                a.independent_worker_count,
                a.cooperative_worker_count,
                a.student_worker_count,
                a.mission_worker_count,
                a.contractor_worker_count,
                a.status::text,
                a.finalized_at::text,
                count(i.id)::int AS total,
                count(i.id) FILTER (WHERE i.status = 'compliant')::int AS compliant,
                count(i.id) FILTER (WHERE i.status = 'partial')::int AS partial,
                count(i.id) FILTER (WHERE i.status = 'non_compliant')::int AS non_compliant,
                count(i.id) FILTER (WHERE i.status = 'pending')::int AS pending,
                count(i.id) FILTER (WHERE i.source = 'auto')::int AS auto
           FROM sst.self_assessments a
           LEFT JOIN sst.self_assessment_items i
             ON i.assessment_id = a.id AND i.is_applicable
          WHERE a.tenant_id = $1 AND a.year = $2
          GROUP BY a.id`,
        [actor.tenantId, year],
      );

      const committees = await client.query<{
        total: number;
        conformed: number;
      }>(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE status = 'conformed')::int AS conformed
           FROM sst.committees
          WHERE tenant_id = $1 AND year = $2 AND deleted_at IS NULL`,
        [actor.tenantId, year],
      );

      const atelRecords = await client.query<AtelRecordRow>(
        `SELECT id, title, start_date::text, status, metadata, created_at::text
           FROM sst.management_records
          WHERE tenant_id = $1
            AND record_type = 'atel'
            AND deleted_at IS NULL
            AND status <> 'cancelled'
          ORDER BY coalesce(start_date, created_at::date), created_at`,
        [actor.tenantId],
      );
      const events = atelRecords.rows
        .map(toAtelEvent)
        .filter((event): event is AtelEvent => event !== null);
      const yearEvents = events.filter((event) => event.year === year);
      const atEvents = yearEvents.filter((event) => event.type === 'AT');
      const fatalAtEvents = atEvents.filter((event) => event.fatal);
      const newElEvents = yearEvents.filter((event) => event.type === 'EL');
      const prevalentElEvents = events.filter((event) =>
        isPrevalentInYear(event, year),
      );
      const lostDays = atEvents.reduce(
        (total, event) => total + event.lost_days,
        0,
      );
      const chargedDays = atEvents.reduce(
        (total, event) => total + event.charged_days,
        0,
      );
      const severityDays = lostDays + chargedDays;

      const trainingRecord = await client.query<{
        payload: Record<string, unknown>;
      }>(
        `SELECT payload FROM sst.standard_records_annual
          WHERE tenant_id = $1 AND standard_code = '1.2.1' AND year = $2
            AND deleted_at IS NULL`,
        [actor.tenantId, year],
      );
      const trainingProgram = parseTrainingProgram(
        trainingRecord.rows[0]?.payload ?? null,
        year,
      );
      const managementTraining = await client.query<{
        total: number;
        completed: number;
      }>(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE status IN ('completed', 'verified'))::int AS completed
           FROM sst.management_records
          WHERE tenant_id = $1
            AND record_type = 'capacitacion'
            AND deleted_at IS NULL
            AND (start_date IS NULL OR extract(year from start_date) = $2)`,
        [actor.tenantId, year],
      );

      const epp = await client.query<{
        month: string;
        deliveries: number;
        items: number;
      }>(
        `SELECT to_char(date_trunc('month', d.delivered_at), 'YYYY-MM') AS month,
                count(DISTINCT d.id)::int AS deliveries,
                coalesce(sum(i.quantity), 0)::int AS items
           FROM sst.epp_deliveries d
           LEFT JOIN sst.epp_delivery_items i
             ON i.delivery_id = d.id AND i.tenant_id = d.tenant_id
          WHERE d.tenant_id = $1
            AND d.status = 'completada'
            AND d.delivered_at >= make_date($2, 1, 1)
            AND d.delivered_at < make_date($2 + 1, 1, 1)
          GROUP BY 1
          ORDER BY 1`,
        [actor.tenantId, year],
      );

      const pendingEpp = await client.query<{ count: number }>(
        `SELECT count(*)::int AS count
           FROM sst.epp_deliveries
          WHERE tenant_id = $1
            AND status::text = 'pendiente_aceptacion'`,
        [actor.tenantId],
      );

      const hygiene = await client.query<{
        measurements: number;
        dosimetry: number;
        open_alerts: number;
        critical_alerts: number;
      }>(
        `SELECT
           (SELECT count(*)::int
              FROM sst.environmental_measurements
             WHERE tenant_id = $1
               AND deleted_at IS NULL
               AND extract(year from measured_at) = $2) AS measurements,
           (SELECT count(*)::int
              FROM sst.dosimetry_records
             WHERE tenant_id = $1
               AND deleted_at IS NULL
               AND year = $2) AS dosimetry,
           (SELECT count(*)::int
              FROM sst.hygiene_alerts
             WHERE tenant_id = $1
               AND deleted_at IS NULL
               AND status <> 'closed') AS open_alerts,
           (SELECT count(*)::int
              FROM sst.hygiene_alerts
             WHERE tenant_id = $1
               AND deleted_at IS NULL
               AND status <> 'closed'
               AND severity = 'critical') AS critical_alerts`,
        [actor.tenantId, year],
      );

      const emergency = await client.query<{
        total: number;
        executed: number;
      }>(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE status = 'executed')::int AS executed
           FROM sst.emergency_drills
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND (scheduled_date IS NULL OR extract(year from scheduled_date) = $2)`,
        [actor.tenantId, year],
      );

      const management = await client.query<{
        record_type: string;
        status: string;
        count: number;
      }>(
        `SELECT record_type, status, count(*)::int AS count
           FROM sst.management_records
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND (start_date IS NULL OR extract(year from start_date) = $2)
          GROUP BY 1, 2`,
        [actor.tenantId, year],
      );
      const managementByType: Record<
        string,
        {
          total: number;
          completed: number;
          in_progress: number;
          pending: number;
          cancelled: number;
        }
      > = {};
      for (const row of management.rows) {
        const entry = (managementByType[row.record_type] ??= {
          total: 0,
          completed: 0,
          in_progress: 0,
          pending: 0,
          cancelled: 0,
        });
        const count = Number(row.count) || 0;
        entry.total += count;
        if (row.status === 'completed' || row.status === 'verified') {
          entry.completed += count;
        } else if (row.status === 'in_progress') {
          entry.in_progress += count;
        } else if (row.status === 'cancelled') {
          entry.cancelled += count;
        } else {
          entry.pending += count;
        }
      }

      const budgetRecord = await client.query<{
        payload: Record<string, unknown>;
      }>(
        `SELECT payload FROM sst.standard_records
          WHERE tenant_id = $1 AND standard_code = '1.1.3'
            AND deleted_at IS NULL`,
        [actor.tenantId],
      );
      let budget:
        | {
            mode: 'simple' | 'legacy';
            approved_total: number;
            executed_total: number;
            remaining_total: number;
            execution_pct: number;
            next_year_projection: number;
            expenses_count: number;
          }
        | null = null;
      if (budgetRecord.rows[0]) {
        try {
          const payload = resourceBudgetPayload(
            budgetRecord.rows[0].payload,
            year,
          );
          const sources = await loadResourceBudgetSources(
            client,
            actor.tenantId,
            year,
          );
          const view = resourceBudgetView(payload, sources, year);
          budget = {
            mode: view.mode,
            approved_total: view.approved_total,
            executed_total: view.executed_total,
            remaining_total: view.remaining_total,
            execution_pct: view.execution_pct,
            next_year_projection:
              view.mode === 'simple' ? view.next_year.projected_total : 0,
            expenses_count:
              view.mode === 'simple' ? view.expenses.length : view.rows.length,
          };
        } catch {
          budget = null;
        }
      }

      const casesSummary = await client.query<{
        total: number;
        open: number;
        resolved: number;
        closed: number;
        cancelled: number;
        avg_resolution_days: number;
      }>(
        `SELECT count(*)::int AS total,
                count(*) FILTER (
                  WHERE status NOT IN ('closed', 'cancelled')
                )::int AS open,
                count(*) FILTER (WHERE status = 'resolved')::int AS resolved,
                count(*) FILTER (WHERE status = 'closed')::int AS closed,
                count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
                coalesce(
                  avg(extract(epoch from (closed_at - created_at)) / 86400)
                    FILTER (WHERE closed_at IS NOT NULL),
                  0
                )::float8 AS avg_resolution_days
           FROM sst.cases
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND extract(year from created_at) = $2`,
        [actor.tenantId, year],
      );
      const casesByArea = await client.query<{
        current_area: string;
        total: number;
        open: number;
        closed: number;
      }>(
        `SELECT current_area,
                count(*)::int AS total,
                count(*) FILTER (
                  WHERE status NOT IN ('closed', 'cancelled')
                )::int AS open,
                count(*) FILTER (WHERE status = 'closed')::int AS closed
           FROM sst.cases
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND extract(year from created_at) = $2
          GROUP BY current_area`,
        [actor.tenantId, year],
      );
      const casesByAreaParticipation = await client.query<{
        area: string;
        participated: number;
      }>(
        `SELECT area, count(DISTINCT case_id)::int AS participated
           FROM (
             SELECT t.case_id, t.from_area AS area
               FROM sst.case_transfers t
               JOIN sst.cases c
                 ON c.id = t.case_id AND c.tenant_id = t.tenant_id
              WHERE t.tenant_id = $1
                AND c.deleted_at IS NULL
                AND extract(year from c.created_at) = $2
             UNION ALL
             SELECT t.case_id, t.to_area AS area
               FROM sst.case_transfers t
               JOIN sst.cases c
                 ON c.id = t.case_id AND c.tenant_id = t.tenant_id
              WHERE t.tenant_id = $1
                AND c.deleted_at IS NULL
                AND extract(year from c.created_at) = $2
             UNION ALL
             SELECT c.id AS case_id, c.origin_area AS area
               FROM sst.cases c
              WHERE c.tenant_id = $1
                AND c.deleted_at IS NULL
                AND extract(year from c.created_at) = $2
             UNION ALL
             SELECT c.id AS case_id, c.current_area AS area
               FROM sst.cases c
              WHERE c.tenant_id = $1
                AND c.deleted_at IS NULL
                AND extract(year from c.created_at) = $2
           ) participation
          GROUP BY area`,
        [actor.tenantId, year],
      );
      const casesByStatus = await client.query<{
        status: string;
        count: number;
      }>(
        `SELECT status, count(*)::int AS count
           FROM sst.cases
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND extract(year from created_at) = $2
          GROUP BY status`,
        [actor.tenantId, year],
      );
      const casesOpened = await client.query<{
        month: string;
        count: number;
      }>(
        `SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month,
                count(*)::int AS count
           FROM sst.cases
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND extract(year from created_at) = $2
          GROUP BY 1`,
        [actor.tenantId, year],
      );
      const casesClosed = await client.query<{
        month: string;
        count: number;
      }>(
        `SELECT to_char(date_trunc('month', closed_at), 'YYYY-MM') AS month,
                count(*)::int AS count
           FROM sst.cases
          WHERE tenant_id = $1
            AND deleted_at IS NULL
            AND closed_at IS NOT NULL
            AND extract(year from closed_at) = $2
          GROUP BY 1`,
        [actor.tenantId, year],
      );

      const policyPublication = await client.query<{
        version: string;
        published_at: string;
      }>(
        `SELECT version, published_at::text
           FROM sst.policy_publications
          WHERE tenant_id = $1 AND standard_code = '2.1.1'
          ORDER BY published_at DESC
          LIMIT 1`,
        [actor.tenantId],
      );
      let policy = null;
      if (policyPublication.rows[0]) {
        const publication = policyPublication.rows[0];
        const acknowledgements = await client.query<{
          acknowledged: number;
        }>(
          `SELECT count(DISTINCT user_id)::int AS acknowledged
             FROM sst.policy_acknowledgements
            WHERE tenant_id = $1
              AND standard_code = '2.1.1'
              AND policy_version = $2`,
          [actor.tenantId, publication.version],
        );
        const acknowledged = acknowledgements.rows[0]?.acknowledged ?? 0;
        const eligibleResult = await client.query<{ count: number }>(
          `SELECT app.sst_policy_eligible_count($1) AS count`,
          [actor.tenantId],
        );
        const eligible = Number(eligibleResult.rows[0]?.count) || 0;
        policy = {
          version: publication.version,
          published_at: publication.published_at,
          acknowledged,
          eligible,
          pending: Math.max(eligible - acknowledged, 0),
        };
      }

      const emo = await client.query<{
        performed: number;
        pending: number;
        due_soon: number;
      }>(
        `SELECT
           count(*) FILTER (
             WHERE performed_date IS NOT NULL
               AND extract(year from performed_date) = $2
           )::int AS performed,
           count(*) FILTER (
             WHERE status IN ('pending', 'scheduled')
               AND scheduled_date IS NOT NULL
               AND extract(year from scheduled_date) = $2
           )::int AS pending,
           count(*) FILTER (
             WHERE next_exam_date IS NOT NULL
               AND next_exam_date >= current_date
               AND next_exam_date <= current_date + 30
           )::int AS due_soon
         FROM sst.occupational_exams
        WHERE tenant_id = $1 AND deleted_at IS NULL`,
        [actor.tenantId, year],
      );

      const assessmentRow = assessment.rows[0] ?? null;
      const assessmentBaseWorkers = assessmentRow?.worker_count ?? 0;
      const assessmentExternalWorkers =
        (assessmentRow?.independent_worker_count ?? 0) +
        (assessmentRow?.cooperative_worker_count ?? 0) +
        (assessmentRow?.student_worker_count ?? 0) +
        (assessmentRow?.mission_worker_count ?? 0) +
        (assessmentRow?.contractor_worker_count ?? 0);
      const assessmentWorkers =
        assessmentBaseWorkers + assessmentExternalWorkers;
      const maxShiftWorkers = Math.max(
        0,
        ...absenceMonths.rows.map((row) => Number(row.shift_workers) || 0),
      );
      const fallbackWorkers = Number(activeWorkers.rows[0]?.count) || 0;
      const workers =
        assessmentBaseWorkers > 0 || assessmentExternalWorkers > 0
          ? assessmentWorkers
          : maxShiftWorkers > 0
            ? maxShiftWorkers
            : fallbackWorkers;
      const workerSource =
        assessmentBaseWorkers > 0 || assessmentExternalWorkers > 0
          ? 'Autoevaluación del año'
          : maxShiftWorkers > 0
            ? 'Cuadro de turnos'
            : 'Colaboradores activos';
      const monthlyShiftWorkers = absenceMonths.rows
        .map((row) => Number(row.shift_workers) || 0)
        .filter((value) => value > 0);
      const averageWorkers =
        monthlyShiftWorkers.length > 0
          ? Math.round(
              (monthlyShiftWorkers.reduce((total, value) => total + value, 0) /
                monthlyShiftWorkers.length +
                assessmentExternalWorkers) *
                100,
            ) / 100
          : workers;

      const absenceByMonth = new Map(
        absenceMonths.rows.map((row) => [row.month, row]),
      );
      const eppByMonth = new Map(
        epp.rows.map((row) => [row.month, row]),
      );
      const openedByMonth = new Map(
        casesOpened.rows.map((row) => [row.month, Number(row.count) || 0]),
      );
      const closedByMonth = new Map(
        casesClosed.rows.map((row) => [row.month, Number(row.count) || 0]),
      );
      const atByMonth = new Map<string, { count: number; lost: number }>();
      for (const event of atEvents) {
        const entry = atByMonth.get(event.month) ?? { count: 0, lost: 0 };
        entry.count += 1;
        entry.lost += event.lost_days;
        atByMonth.set(event.month, entry);
      }
      const elByMonth = new Map<string, number>();
      for (const event of newElEvents) {
        elByMonth.set(event.month, (elByMonth.get(event.month) ?? 0) + 1);
      }

      const months = monthKeys(year).map((month) => {
        const absence = absenceByMonth.get(month);
        const shiftWorkers = Number(absence?.shift_workers) || 0;
        const scheduledDays = Number(absence?.scheduled_days) || 0;
        const commonDays = Number(absence?.common_incapacity_days) || 0;
        const workDays = Number(absence?.work_incapacity_days) || 0;
        const at = atByMonth.get(month) ?? { count: 0, lost: 0 };
        const eppMonth = eppByMonth.get(month);
        return {
          month,
          workers:
            shiftWorkers > 0
              ? shiftWorkers + assessmentExternalWorkers
              : workers,
          hours: Number(absence?.total_hours) || 0,
          scheduled_days: scheduledDays,
          absences: Number(absence?.absences) || 0,
          at_count: at.count,
          lost_days: at.lost,
          el_new: elByMonth.get(month) ?? 0,
          incapacity_count: Number(absence?.approved_incapacities) || 0,
          incapacity_days: Number(absence?.approved_incapacity_days) || 0,
          common_incapacity_days: commonDays,
          work_incapacity_days: workDays,
          pending_incapacities:
            Number(absence?.pending_incapacities) || 0,
          other_absence_days:
            Number(absence?.approved_other_absence_days) || 0,
          absence_rate:
            scheduledDays > 0
              ? percent(commonDays + workDays, scheduledDays)
              : null,
          trainings_executed: trainingProgram.byMonth[month] ?? 0,
          epp_deliveries: Number(eppMonth?.deliveries) || 0,
          epp_items: Number(eppMonth?.items) || 0,
          cases_opened: openedByMonth.get(month) ?? 0,
          cases_closed: closedByMonth.get(month) ?? 0,
        };
      });

      const totals = absenceTotals.rows[0] ?? {
        approved_incapacities: 0,
        approved_incapacity_days: 0,
        common_incapacity_days: 0,
        work_incapacity_days: 0,
        pending_incapacities: 0,
        approved_other_absence_days: 0,
      };
      const totalScheduledDays = months.reduce(
        (sum, month) => sum + month.scheduled_days,
        0,
      );
      const casesTotal = casesSummary.rows[0] ?? {
        total: 0,
        open: 0,
        resolved: 0,
        closed: 0,
        cancelled: 0,
        avg_resolution_days: 0,
      };
      const areas = [
        'sst',
        'tic',
        'mantenimiento',
        'activos_fijos',
        'compras',
      ];
      const casesByAreaMap = new Map(
        casesByArea.rows.map((row) => [row.current_area, row]),
      );
      const participationMap = new Map(
        casesByAreaParticipation.rows.map((row) => [
          row.area,
          Number(row.participated) || 0,
        ]),
      );
      const casesByStatusMap = Object.fromEntries(
        casesByStatus.rows.map((row) => [row.status, Number(row.count) || 0]),
      );

      return {
        year,
        generated_at: new Date().toISOString(),
        workers: {
          count: workers,
          source: workerSource,
          average_count: averageWorkers,
        },
        compliance: assessmentRow
          ? {
              status: assessmentRow.status,
              compliance_pct: Number(assessmentRow.compliance_pct) || 0,
              rating: assessmentRow.rating,
              worker_count: Number(assessmentRow.worker_count) || 0,
              finalized_at: assessmentRow.finalized_at,
              total: Number(assessmentRow.total) || 0,
              compliant: Number(assessmentRow.compliant) || 0,
              partial: Number(assessmentRow.partial) || 0,
              non_compliant: Number(assessmentRow.non_compliant) || 0,
              pending: Number(assessmentRow.pending) || 0,
              auto: Number(assessmentRow.auto) || 0,
            }
          : null,
        indicators: {
          frequency: percent(atEvents.length, workers),
          severity: percent(severityDays, workers),
          mortality: percent(fatalAtEvents.length, atEvents.length),
          prevalence: perHundredThousand(
            prevalentElEvents.length,
            averageWorkers,
          ),
          incidence: perHundredThousand(newElEvents.length, averageWorkers),
          absence_rate: percent(
            (Number(totals.common_incapacity_days) || 0) +
              (Number(totals.work_incapacity_days) || 0),
            totalScheduledDays,
          ),
          at_count: atEvents.length,
          fatal_at_count: fatalAtEvents.length,
          lost_days: lostDays,
          charged_days: chargedDays,
          severity_days: severityDays,
          new_el_count: newElEvents.length,
          prevalent_el_count: prevalentElEvents.length,
          common_incapacity_days:
            Number(totals.common_incapacity_days) || 0,
          work_incapacity_days:
            Number(totals.work_incapacity_days) || 0,
          incapacity_days:
            Number(totals.approved_incapacity_days) || 0,
          pending_incapacities:
            Number(totals.pending_incapacities) || 0,
          scheduled_days: totalScheduledDays,
        },
        months,
        events: events
          .filter(
            (event) =>
              event.year === year ||
              (event.type === 'EL' && isPrevalentInYear(event, year)),
          )
          .map((event) => ({
            id: event.id,
            type: event.type,
            title: event.title,
            date: event.date,
            month: event.month,
            worker: event.worker,
            diagnosis: event.diagnosis,
            severity: event.severity,
            lost_days: event.lost_days,
            charged_days: event.charged_days,
            fatal: event.fatal,
            case_status: event.case_status,
            closed_date: event.closed_date,
            status: event.status,
          })),
        committees: {
          total: Number(committees.rows[0]?.total) || 0,
          conformed: Number(committees.rows[0]?.conformed) || 0,
        },
        training: {
          source:
            trainingProgram.total > 0
              ? 'Programa 1.2.1'
              : Number(managementTraining.rows[0]?.total) > 0
                ? 'Registros de gestión'
                : 'Sin datos',
          total:
            trainingProgram.total > 0
              ? trainingProgram.total
              : Number(managementTraining.rows[0]?.total) || 0,
          executed:
            trainingProgram.total > 0
              ? trainingProgram.executed
              : Number(managementTraining.rows[0]?.completed) || 0,
          programmed: trainingProgram.programmed,
          cancelled: trainingProgram.cancelled,
          by_month: trainingProgram.byMonth,
          management_total:
            Number(managementTraining.rows[0]?.total) || 0,
          management_completed:
            Number(managementTraining.rows[0]?.completed) || 0,
        },
        epp: {
          deliveries: epp.rows.reduce(
            (sum, row) => sum + (Number(row.deliveries) || 0),
            0,
          ),
          items: epp.rows.reduce(
            (sum, row) => sum + (Number(row.items) || 0),
            0,
          ),
          pending_acceptance: Number(pendingEpp.rows[0]?.count) || 0,
        },
        hygiene: {
          measurements: Number(hygiene.rows[0]?.measurements) || 0,
          dosimetry: Number(hygiene.rows[0]?.dosimetry) || 0,
          open_alerts: Number(hygiene.rows[0]?.open_alerts) || 0,
          critical_alerts: Number(hygiene.rows[0]?.critical_alerts) || 0,
        },
        emergency: {
          total: Number(emergency.rows[0]?.total) || 0,
          executed: Number(emergency.rows[0]?.executed) || 0,
        },
        management: {
          by_type: managementByType,
          plan_anual: managementByType.plan_anual ?? {
            total: 0,
            completed: 0,
            in_progress: 0,
            pending: 0,
            cancelled: 0,
          },
          improvements: managementByType.mejora ?? {
            total: 0,
            completed: 0,
            in_progress: 0,
            pending: 0,
            cancelled: 0,
          },
        },
        budget,
        cases: {
          total: Number(casesTotal.total) || 0,
          open: Number(casesTotal.open) || 0,
          resolved: Number(casesTotal.resolved) || 0,
          closed: Number(casesTotal.closed) || 0,
          cancelled: Number(casesTotal.cancelled) || 0,
          avg_resolution_days:
            Math.round((Number(casesTotal.avg_resolution_days) || 0) * 10) /
            10,
          by_status: casesByStatusMap,
          by_area: areas.map((area) => {
            const row = casesByAreaMap.get(area);
            return {
              area,
              total: Number(row?.total) || 0,
              open: Number(row?.open) || 0,
              closed: Number(row?.closed) || 0,
              participated: participationMap.get(area) ?? 0,
            };
          }),
        },
        policy,
        emo: {
          performed: Number(emo.rows[0]?.performed) || 0,
          pending: Number(emo.rows[0]?.pending) || 0,
          due_soon: Number(emo.rows[0]?.due_soon) || 0,
        },
        sources: [
          'Autoevaluación de estándares mínimos',
          'Investigaciones AT/EL de 3.2.1 y 3.2.2',
          'Novedades e incapacidades',
          'Cuadro de turnos',
          'Programa de capacitación 1.2.1',
          'Entregas de EPP',
          'Higiene ocupacional y dosimetría',
          'Plan de emergencias y simulacros',
          'Planes, inspecciones y acciones de mejora',
          'Presupuesto SST 1.1.3',
          'Casos por áreas',
          'Política SST y acuses',
          'Exámenes médicos ocupacionales',
        ],
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
