import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { setTenantContext, withTransaction } from '../../../lib/db.js';
import { AppError } from '../../../lib/errors.js';
import { mapPostgresError } from '../../../lib/pg-errors.js';
import { logMedicalAccess, type MedicalAccessActor } from './access-log.js';

export const workerHealthParamsSchema = z.object({
  employeeId: z.string().uuid(),
});
export const workerHealthQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  view: z
    .enum(['summary', 'year', 'history', 'current', 'upcoming'])
    .optional()
    .default('summary'),
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export interface WorkerExam {
  id: string;
  exam_type: string;
  status: string;
  scheduled_date: string | null;
  performed_date: string | null;
  provider_name: string | null;
  concept: string | null;
  result_summary: string | null;
  document_path: string | null;
  recommendations_document_path: string | null;
  next_exam_date: string | null;
  notes: string | null;
  created_at: string;
  paraclinicals: Array<{
    name: string;
    result: string | null;
    abnormal: boolean;
    performed_at: string | null;
    document_path: string | null;
  }>;
}

export interface WorkerRecommendation {
  id: string;
  exam_id: string | null;
  kind: 'restriction' | 'recommendation';
  description: string;
  is_permanent: boolean;
  start_date: string | null;
  end_date: string | null;
  max_risk_level: string | null;
  status: string;
  notes: string | null;
  created_at: string;
}

export interface WorkerSveRecord {
  id: string;
  program: string;
  record_kind: string | null;
  sve_year: number | null;
  status: string;
  progress: number;
  title: string;
  description: string | null;
  start_date: string | null;
  due_date: string | null;
  evidence_path: string | null;
  evidence_name: string | null;
  inclusion_criteria: string | null;
  last_evaluation_date: string | null;
  next_evaluation_date: string | null;
  findings: string | null;
  restrictions: string | null;
  recommendations: string | null;
  application_date: string | null;
  next_application_date: string | null;
  risk_level: string | null;
  coverage: string | null;
  provider: string | null;
  sst_responsible: string | null;
  intervention_plan: string | null;
  created_at: string;
}

export interface WorkerExposure {
  assessment_id: string;
  hazard: string;
  factor: string;
  task: string;
  exposure_route: string | null;
  risk_score: number | null;
  decision: string;
  frequency: string | null;
  minutes: number | null;
  rationale: string;
  revision: number;
  recorded_at: string;
}

type Metadata = Record<string, unknown>;

function text(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  return null;
}

function metaText(meta: Metadata, key: string) {
  return text(meta[key]);
}

function mapSveRecord(row: {
  id: string;
  status: string;
  progress: number;
  title: string;
  description: string | null;
  start_date: string | null;
  due_date: string | null;
  evidence_path: string | null;
  evidence_name: string | null;
  metadata: Metadata;
  created_at: string;
}): WorkerSveRecord | null {
  const program = metaText(row.metadata, 'sve_program');
  if (!program) return null;
  const yearRaw = Number(row.metadata.sve_year);
  const sveYear =
    Number.isInteger(yearRaw) && yearRaw >= 2020 && yearRaw <= 2100
      ? yearRaw
      : row.start_date
        ? Number(row.start_date.slice(0, 4))
        : row.created_at
          ? Number(row.created_at.slice(0, 4))
          : null;
  return {
    id: row.id,
    program,
    record_kind: metaText(row.metadata, 'record_kind'),
    sve_year: sveYear,
    status: row.status,
    progress: row.progress,
    title: row.title,
    description: row.description,
    start_date: row.start_date,
    due_date: row.due_date,
    evidence_path: row.evidence_path,
    evidence_name: row.evidence_name,
    inclusion_criteria: metaText(row.metadata, 'inclusion_criteria'),
    last_evaluation_date: metaText(row.metadata, 'last_evaluation_date'),
    next_evaluation_date: metaText(row.metadata, 'next_evaluation_date'),
    findings: metaText(row.metadata, 'findings'),
    restrictions: metaText(row.metadata, 'restrictions'),
    recommendations: metaText(row.metadata, 'recommendations'),
    application_date: metaText(row.metadata, 'application_date'),
    next_application_date: metaText(row.metadata, 'next_application_date'),
    risk_level: metaText(row.metadata, 'risk_level'),
    coverage: metaText(row.metadata, 'coverage'),
    provider: metaText(row.metadata, 'provider'),
    sst_responsible: metaText(row.metadata, 'sst_responsible'),
    intervention_plan: metaText(row.metadata, 'intervention_plan'),
    created_at: row.created_at,
  };
}

function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function buildWorkerHealthSummary(input: {
  exams: WorkerExam[];
  recommendations: WorkerRecommendation[];
  sveRecords: WorkerSveRecord[];
  exposures: WorkerExposure[];
  today: string;
}) {
  const latestExam = input.exams[0] ?? null;
  const nextExamDate =
    input.exams
      .map((exam) => exam.next_exam_date)
      .filter((value): value is string => Boolean(value))
      .sort()[0] ?? null;
  const activeRecommendations = input.recommendations.filter(
    (item) =>
      item.status === 'active' &&
      (item.is_permanent ||
        !item.end_date ||
        item.end_date >= input.today),
  );
  const restrictions = activeRecommendations.filter(
    (item) => item.kind === 'restriction',
  );
  const recommendations = activeRecommendations.filter(
    (item) => item.kind === 'recommendation',
  );
  const sveActive = input.sveRecords.filter((record) =>
    ['planned', 'in_progress'].includes(record.status),
  );
  const svePrograms = [...new Set(sveActive.map((record) => record.program))];
  const sveDue = sveActive.filter((record) => {
    const due =
      record.due_date ??
      record.next_evaluation_date ??
      record.next_application_date;
    return Boolean(due) && due! < input.today;
  }).length;
  const pendingExams = input.exams.filter((exam) =>
    ['pending', 'scheduled'].includes(exam.status),
  ).length;
  const performedExams = input.exams.filter(
    (exam) =>
      Boolean(exam.performed_date) ||
      ['performed', 'pending_result', 'finished'].includes(exam.status),
  ).length;
  const gaps: string[] = [];
  if (performedExams === 0) gaps.push('Sin EMO realizado');
  if (nextExamDate) {
    if (nextExamDate < input.today) gaps.push('EMO vencido');
    else if (nextExamDate <= addDays(input.today, 30)) {
      gaps.push('EMO próximo a vencer');
    }
  }
  if (input.exposures.length > 0 && sveActive.length === 0) {
    gaps.push('Exposición confirmada sin programa SVE activo');
  }
  if (sveDue > 0) {
    gaps.push(`${sveDue} seguimiento(s) SVE vencido(s)`);
  }
  return {
    latest_exam_date: latestExam?.performed_date ?? latestExam?.scheduled_date ?? null,
    latest_exam_concept: latestExam?.concept ?? null,
    latest_exam_status: latestExam?.status ?? null,
    next_exam_date: nextExamDate,
    total_exams: input.exams.length,
    performed_exams: performedExams,
    pending_exams: pendingExams,
    active_restrictions: restrictions.length,
    active_recommendations: recommendations.length,
    sve_active: sveActive.length,
    sve_programs: svePrograms,
    sve_due: sveDue,
    confirmed_exposures: input.exposures.length,
    gaps,
  };
}

async function loadWorkerHealth(
  client: PoolClient,
  tenantId: string,
  employeeId: string,
) {
  const employeeResult = await client.query<{
    id: string;
    name: string;
    document_number: string | null;
    employment_status: string | null;
    site_id: string | null;
    site_name: string | null;
    area_id: string | null;
    area_name: string | null;
    position_id: string | null;
    position_name: string | null;
  }>(
    `SELECT e.id,
            trim(e.first_name || ' ' || coalesce(e.last_name, '')) AS name,
            e.document_number, e.employment_status,
            e.site_id, s.name AS site_name,
            e.area_id, a.name AS area_name,
            e.position_id, p.name AS position_name
       FROM hr.employees e
       LEFT JOIN core.sites s ON s.id = e.site_id AND s.deleted_at IS NULL
       LEFT JOIN core.areas a ON a.id = e.area_id AND a.deleted_at IS NULL
       LEFT JOIN core.positions p ON p.id = e.position_id AND p.deleted_at IS NULL
      WHERE e.tenant_id = $1 AND e.id = $2::uuid AND e.deleted_at IS NULL
        AND (app.has_tenant_wide_access() OR app.is_site_accessible(e.site_id))
      LIMIT 1`,
    [tenantId, employeeId],
  );
  const employee = employeeResult.rows[0];
  if (!employee) {
    throw new AppError(
      'not_found',
      'Colaborador no disponible en tu ámbito de acceso.',
      404,
    );
  }
  const [examsResult, recommendationsResult, sveResult, exposuresResult] =
    await Promise.all([
      client.query<{
        id: string;
        exam_type: string;
        status: string;
        scheduled_date: string | null;
        performed_date: string | null;
        provider_name: string | null;
        concept: string | null;
        result_summary: string | null;
        document_path: string | null;
        recommendations_document_path: string | null;
        next_exam_date: string | null;
        notes: string | null;
        created_at: string;
        paraclinicals: WorkerExam['paraclinicals'];
      }>(
        `SELECT x.id, x.exam_type::text AS exam_type, x.status::text AS status,
                x.scheduled_date::text AS scheduled_date,
                x.performed_date::text AS performed_date,
                x.provider_name, x.concept::text AS concept, x.result_summary,
                x.document_path, x.recommendations_document_path,
                x.next_exam_date::text AS next_exam_date, x.notes, x.created_at,
                coalesce((
                  SELECT jsonb_agg(jsonb_build_object(
                    'name', pc.name,
                    'result', ep.result_value,
                    'abnormal', ep.is_abnormal,
                    'performed_at', ep.performed_at::text,
                    'document_path', ep.document_path
                  ) ORDER BY pc.name)
                    FROM sst.exam_paraclinicals ep
                    JOIN sst.paraclinical_catalog pc
                      ON pc.id = ep.paraclinical_id
                   WHERE ep.exam_id = x.id AND ep.tenant_id = x.tenant_id
                ), '[]'::jsonb) AS paraclinicals
           FROM sst.occupational_exams x
          WHERE x.tenant_id = $1 AND x.employee_id = $2::uuid
            AND x.deleted_at IS NULL
          ORDER BY coalesce(x.performed_date, x.scheduled_date, x.created_at::date) DESC,
                   x.created_at DESC`,
        [tenantId, employeeId],
      ),
      client.query<WorkerRecommendation>(
        `SELECT r.id, r.exam_id, r.kind::text AS kind, r.description,
                r.is_permanent, r.start_date::text AS start_date,
                r.end_date::text AS end_date,
                r.max_risk_level::text AS max_risk_level,
                CASE
                  WHEN r.status = 'active' AND NOT r.is_permanent
                   AND r.end_date IS NOT NULL
                   AND r.end_date < (now() AT TIME ZONE 'America/Bogota')::date
                  THEN 'expired'
                  ELSE r.status
                END AS status,
                r.notes, r.created_at
           FROM sst.occupational_recommendations r
          WHERE r.tenant_id = $1 AND r.employee_id = $2::uuid
            AND r.deleted_at IS NULL
          ORDER BY r.created_at DESC`,
        [tenantId, employeeId],
      ),
      client.query<{
        id: string;
        status: string;
        progress: number;
        title: string;
        description: string | null;
        start_date: string | null;
        due_date: string | null;
        evidence_path: string | null;
        evidence_name: string | null;
        metadata: Metadata;
        created_at: string;
      }>(
        `SELECT r.id, r.status, r.progress, r.title, r.description,
                r.start_date::text AS start_date, r.due_date::text AS due_date,
                r.evidence_path, r.evidence_name, r.metadata,
                r.created_at::text AS created_at
           FROM sst.management_records r
          WHERE r.tenant_id = $1
            AND r.deleted_at IS NULL
            AND r.record_type = 'otro'
            AND r.metadata ? 'sve_program'
            AND coalesce(nullif(r.metadata->>'employee_id', ''),
                        r.responsible_employee_id::text) = $2::text
          ORDER BY r.created_at DESC`,
        [tenantId, employeeId],
      ),
      client.query<WorkerExposure>(
        `WITH latest AS (
           SELECT DISTINCT ON (assessment_id)
                  assessment_id, decision, frequency, minutes, rationale,
                  revision, recorded_at
             FROM sst.employee_exposure_reviews
            WHERE tenant_id = $1 AND employee_id = $2::uuid
            ORDER BY assessment_id, revision DESC
         )
         SELECT l.assessment_id, h.name AS hazard, h.factor::text AS factor,
                r.task, r.exposure_route, r.risk_score::float8 AS risk_score,
                l.decision, l.frequency, l.minutes, l.rationale, l.revision,
                l.recorded_at::text AS recorded_at
           FROM latest l
           JOIN sst.risk_assessments r
             ON r.id = l.assessment_id AND r.tenant_id = $1
            AND r.deleted_at IS NULL
           JOIN sst.hazard_catalog h ON h.id = r.hazard_id
          WHERE l.decision = 'confirmed'
          ORDER BY r.risk_score DESC NULLS LAST, h.name`,
        [tenantId, employeeId],
      ),
    ]);
  const sveRecords = sveResult.rows
    .map(mapSveRecord)
    .filter((record): record is WorkerSveRecord => Boolean(record));
  return {
    employee,
    exams: examsResult.rows,
    recommendations: recommendationsResult.rows,
    exposures: exposuresResult.rows,
    sveRecords,
  };
}

export interface WorkerHealthQueryOptions {
  year?: number;
  view?: 'summary' | 'year' | 'history' | 'current' | 'upcoming';
  page?: number;
  pageSize?: number;
}

function yearOfDate(value: string | null | undefined): number | null {
  const year = Number(String(value ?? '').slice(0, 4));
  return Number.isInteger(year) && year >= 1900 && year <= 2100
    ? year
    : null;
}

function examYear(exam: WorkerExam): number | null {
  return (
    yearOfDate(exam.performed_date) ??
    yearOfDate(exam.scheduled_date) ??
    yearOfDate(exam.created_at)
  );
}

function sveYear(record: WorkerSveRecord): number | null {
  return (
    record.sve_year ??
    yearOfDate(record.start_date) ??
    yearOfDate(record.created_at)
  );
}

function paginate<T>(items: T[], page: number, pageSize: number) {
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total: items.length,
    page,
    page_size: pageSize,
    has_more: start + pageSize < items.length,
  };
}

export async function getWorkerOccupationalHealth(
  pool: Pool,
  actor: MedicalAccessActor,
  employeeId: string,
  optionsOrYear?: number | WorkerHealthQueryOptions,
) {
  const options: WorkerHealthQueryOptions =
    typeof optionsOrYear === 'number'
      ? { year: optionsOrYear }
      : (optionsOrYear ?? {});
  const view = options.view ?? 'summary';
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.max(1, Math.min(100, options.pageSize ?? 20));
  try {
    return await withTransaction(pool, async (client) => {
      await setTenantContext(
        client,
        actor.tenantId,
        actor.userId,
        actor.requestId,
      );
      const permissions = await client.query<{
        medical: boolean;
        sst: boolean;
        employee: boolean;
      }>(
        `SELECT app.has_permission('sst.medical.read') AS medical,
                app.has_permission('sst.read') AS sst,
                app.has_permission('employee.read') AS employee`,
      );
      const access = permissions.rows[0];
      if (!access?.medical || !access.sst || !access.employee) {
        throw new AppError(
          'forbidden',
          'Tu rol no tiene permiso para consultar el resumen ocupacional individual.',
          403,
        );
      }
      const loaded = await loadWorkerHealth(client, actor.tenantId, employeeId);
      const today = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'America/Bogota',
      }).format(new Date());
      const currentYear = yearOfDate(today) ?? Number(today.slice(0, 4));
      const selectedYear = options.year ?? currentYear;
      const summary = buildWorkerHealthSummary({
        exams: loaded.exams,
        recommendations: loaded.recommendations,
        sveRecords: loaded.sveRecords,
        exposures: loaded.exposures,
        today,
      });
      const yearExams = loaded.exams.filter(
        (exam) => examYear(exam) === selectedYear,
      );
      const yearSve = loaded.sveRecords.filter(
        (record) => sveYear(record) === selectedYear,
      );
      const yearExposures = loaded.exposures.filter(
        (exposure) => yearOfDate(exposure.recorded_at) === selectedYear,
      );
      const yearSummary = buildWorkerHealthSummary({
        exams: yearExams,
        recommendations: loaded.recommendations,
        sveRecords: yearSve,
        exposures: yearExposures,
        today,
      });
      const historyExams = paginate(loaded.exams, page, pageSize);
      const historySve = paginate(loaded.sveRecords, page, pageSize);
      const historyExposures = paginate(
        loaded.exposures,
        page,
        pageSize,
      );
      const activeRecommendations = loaded.recommendations.filter(
        (item) =>
          item.status === 'active' &&
          (item.is_permanent ||
            !item.end_date ||
            item.end_date >= today),
      );
      const activeRestrictions = activeRecommendations.filter(
        (item) => item.kind === 'restriction',
      );
      const currentRecommendations = activeRecommendations.filter(
        (item) => item.kind === 'recommendation',
      );
      const upcomingExams = loaded.exams
        .filter((exam) =>
          ['pending', 'scheduled'].includes(exam.status) ||
          Boolean(exam.next_exam_date),
        )
        .sort((a, b) =>
          String(a.next_exam_date ?? a.scheduled_date ?? '').localeCompare(
            String(b.next_exam_date ?? b.scheduled_date ?? ''),
          ),
        );
      const upcomingSve = loaded.sveRecords
        .filter((record) => ['planned', 'in_progress'].includes(record.status))
        .sort((a, b) =>
          String(
            a.due_date ??
              a.next_evaluation_date ??
              a.next_application_date ??
              '',
          ).localeCompare(
            String(
              b.due_date ??
                b.next_evaluation_date ??
                b.next_application_date ??
                '',
            ),
          ),
        );
      const topExams =
        view === 'history'
          ? historyExams.items
          : view === 'current' || view === 'upcoming'
            ? []
            : yearExams;
      const topSve =
        view === 'history'
          ? historySve.items
          : view === 'current' || view === 'upcoming'
            ? []
            : yearSve;
      const topRecommendations =
        view === 'current' || view === 'upcoming'
          ? activeRecommendations
          : loaded.recommendations;
      const topExposures =
        view === 'year' ? yearExposures : loaded.exposures;
      await logMedicalAccess(client, actor, {
        accessKind: 'exam_detail',
        employeeId,
        metadata: {
          scope: view,
          source: 'worker_occupational_health',
          year: selectedYear,
          exams: topExams.length,
          sve: topSve.length,
        },
      });
      return {
        year: selectedYear,
        today,
        view,
        employee: loaded.employee,
        exams: topExams,
        recommendations: topRecommendations,
        sve: {
          records: topSve,
          total: view === 'history' ? historySve.total : yearSve.length,
        },
        exposure: {
          confirmed: topExposures,
          count: topExposures.length,
        },
        summary,
        pagination: { page, page_size: pageSize },
        views: {
          year: {
            year: selectedYear,
            exams: yearExams,
            sve: yearSve,
            exposures: yearExposures,
            summary: yearSummary,
          },
          history: {
            exams: historyExams,
            sve: historySve,
            exposures: historyExposures,
          },
          current: {
            restrictions: activeRestrictions,
            recommendations: currentRecommendations,
            active: activeRecommendations,
          },
          upcoming: {
            exams: upcomingExams,
            sve: upcomingSve,
          },
        },
      };
    });
  } catch (error) {
    throw mapPostgresError(error);
  }
}
