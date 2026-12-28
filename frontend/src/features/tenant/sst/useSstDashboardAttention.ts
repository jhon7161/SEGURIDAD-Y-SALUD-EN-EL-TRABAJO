import { useAppSelector } from '../../../app/hooks';
import { useMemo } from 'react';
import {
  useGetAllRiskControlsQuery,
  useGetSstEcosystemOverviewQuery,
  useGetCommitteesQuery,
  useGetEmergencyOverviewQuery,
  useGetEmoExamsQuery,
  useGetRiskMatrixQuery,
  useGetSstAuditOverviewQuery,
  useGetSstCourseRosterQuery,
  useGetSstManagementRecordsQuery,
  useGetSstSelfAssessmentQuery,
  useGetSstStandardEvidenceQuery,
  useGetSstStandardWorkspaceQuery,
  type SstMatrixRow,
  type SstSelfAssessmentItemStatus,
} from '../../api/tenantApi';
import { REQUIRED_DOCUMENTS } from './documentaryRequirements';
import { cellText } from './indicatorSync';

export type DashboardAlertSeverity = 'overdue' | 'soon' | 'pending';

export interface DashboardAlertItem {
  id: string;
  category: string;
  owner?: string;
  href?: string;
  severity: DashboardAlertSeverity;
  title: string;
  detail: string;
  dueDate: string | null;
  standardCode: string;
  sectionKey: string;
}

export interface DashboardRiskItem {
  id: string;
  hazard: string;
  task: string;
  level: string;
  pendingControls: number;
  totalControls: number;
}

export interface SstDashboardAttention {
  alerts: DashboardAlertItem[];
  alertCounts: {
    overdue: number;
    soon: number;
    pending: number;
  };
  plan: {
    total: number;
    pending: number;
    overdue: number;
    upcoming: number;
  };
  actions: {
    open: number;
    overdue: number;
    completed: number;
  };
  risks: {
    assessments: number;
    critical: number;
    criticalPending: number;
    pendingControls: number;
    verifiedControls: number;
    topRisks: DashboardRiskItem[];
  };
  audit: {
    audited: number;
    conformes: number;
    noConformes: number;
    observations: number;
    openRecommendations: number;
  };
  review: {
    status: SstSelfAssessmentItemStatus | null;
    dueDate: string | null;
    responsible: string | null;
  };
  courses: {
    total: number;
    approved: number;
    pending: number;
    uploaded: number;
    rejected: number;
  };
  documents: {
    requirements: number;
    withPdf: number;
    withoutPdf: number;
  };
  isLoading: boolean;
  isError: boolean;
}

const CONTROL_TYPE_LABELS: Record<string, string> = {
  eliminacion: 'Eliminación',
  sustitucion: 'Sustitución',
  ingenieria: 'Ingeniería',
  administrativo: 'Administrativo',
  epp: 'EPP',
};

const AUDIT_RESULT_LABELS: Record<string, string> = {
  conforme: 'Conforme',
  conforme_con_observaciones: 'Conforme con observaciones',
  no_conforme: 'No conforme',
  no_aplica: 'No aplica',
};

const REVIEW_STATUS_LABELS: Record<SstSelfAssessmentItemStatus, string> = {
  pending: 'Pendiente',
  partial: 'Parcial',
  non_compliant: 'No cumple',
  compliant: 'Cumple',
  not_applicable: 'No aplica',
};

function isoToday(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota',
  }).format(new Date());
}

function addDays(dateValue: string, days: number): string {
  const date = new Date(`${dateValue}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function addMonthsIso(dateValue: string, months: number): string | null {
  const date = dateOnly(dateValue);
  if (!date) return null;
  const [year, month, day] = date.split('-').map(Number);
  const targetIndex = month - 1 + months;
  const targetYear = year + Math.floor(targetIndex / 12);
  const targetMonth = ((targetIndex % 12) + 12) % 12;
  const lastDay = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate();
  const safeDay = Math.min(day, lastDay);
  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(
    safeDay,
  ).padStart(2, '0')}`;
}

function dateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

function normalize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function useSstDashboardAttention(
  year: number,
  enabled = true,
): SstDashboardAttention {
  const queryOptions = { skip: !enabled };
  const medical = useAppSelector((s) =>
    s.auth.context?.permissions.includes('sst.medical.read'),
  );
  const overview = useGetSstEcosystemOverviewQuery({ year }, queryOptions);
  const design = overview.currentData?.design;
  const planQuery = useGetSstStandardWorkspaceQuery(
    { code: '2.4.1', year },
    queryOptions,
  );
  const riskMatrixQuery = useGetRiskMatrixQuery(undefined, queryOptions);
  const riskControlsQuery = useGetAllRiskControlsQuery(undefined, queryOptions);
  const recordsQuery = useGetSstManagementRecordsQuery({}, queryOptions);
  const emoQuery = useGetEmoExamsQuery(
    { track_access: 'true' },
    { skip: !enabled || !medical },
  );
  const emergencyQuery = useGetEmergencyOverviewQuery(undefined, queryOptions);
  const committeesQuery = useGetCommitteesQuery({ year }, queryOptions);
  const auditQuery = useGetSstAuditOverviewQuery({ year }, queryOptions);
  const assessmentQuery = useGetSstSelfAssessmentQuery({ year }, queryOptions);
  const evidenceQuery = useGetSstStandardEvidenceQuery({}, queryOptions);
  const courseRosterQuery = useGetSstCourseRosterQuery({ year }, queryOptions);

  const planRows = planQuery.currentData?.record?.payload?.matrix_rows;
  const riskMatrix = riskMatrixQuery.data;
  const riskControls = riskControlsQuery.currentData?.items;
  const records = recordsQuery.currentData?.items;
  const exams = medical ? emoQuery.currentData?.items : undefined;
  const emergency = emergencyQuery.data;
  const committees = committeesQuery.currentData?.items;
  const auditItems = auditQuery.currentData?.items;
  const auditSummary = auditQuery.currentData?.summary;
  const assessmentItems = assessmentQuery.currentData?.items;
  const assessment = assessmentQuery.currentData?.assessment;
  const evidenceItems = evidenceQuery.currentData?.items;
  const courseItems = courseRosterQuery.currentData?.items;
  const courseSummary = courseRosterQuery.currentData?.summary;
  const isLoading =
    enabled &&
    (overview.isLoading ||
      planQuery.isLoading ||
      riskMatrixQuery.isLoading ||
      riskControlsQuery.isLoading ||
      recordsQuery.isLoading ||
      emoQuery.isLoading ||
      emergencyQuery.isLoading ||
      committeesQuery.isLoading ||
      auditQuery.isLoading ||
      assessmentQuery.isLoading ||
      evidenceQuery.isLoading ||
      courseRosterQuery.isLoading);
  const isError =
    enabled &&
    (overview.isError ||
      planQuery.isError ||
      riskMatrixQuery.isError ||
      riskControlsQuery.isError ||
      recordsQuery.isError ||
      emoQuery.isError ||
      emergencyQuery.isError ||
      committeesQuery.isError ||
      auditQuery.isError ||
      assessmentQuery.isError ||
      evidenceQuery.isError ||
      courseRosterQuery.isError);

  const attention = useMemo(() => {
    const today = isoToday();
    const soonLimit = addDays(today, 30);
    const alerts: DashboardAlertItem[] = [];

    const planRowsSafe = Array.isArray(planRows)
      ? (planRows as SstMatrixRow[])
      : [];
    let planPending = 0;
    let planOverdue = 0;
    let planUpcoming = 0;
    planRowsSafe.forEach((row, index) => {
      const cells = row.cells ?? {};
      const status = normalize(cellText(cells.status));
      if (['cumplida', 'cumplido', 'cancelada', 'cancelado'].includes(status)) {
        return;
      }
      planPending += 1;
      const activity =
        cellText(cells.activity) || `Actividad del Plan Anual #${index + 1}`;
      const responsible = cellText(cells.responsible);
      const endDate = dateOnly(cellText(cells.end_date));
      const isLateStatus = status === 'atrasada' || status === 'atrasado';
      const isOverdue = isLateStatus || Boolean(endDate && endDate < today);
      if (isOverdue) {
        planOverdue += 1;
        alerts.push({
          id: `plan-${index}`,
          category: 'Plan Anual',
          owner: responsible,
          severity: 'overdue',
          title: activity,
          detail: `${responsible ? `${responsible} · ` : ''}${
            endDate ? `Actividad vencida el ${endDate}` : 'Actividad atrasada'
          }`,
          dueDate: endDate,
          standardCode: '2.4.1',
          sectionKey: `alerta-plan-${index}`,
        });
      } else {
        const upcoming = Boolean(endDate && endDate <= soonLimit);
        if (upcoming) planUpcoming += 1;
        alerts.push({
          id: `plan-soon-${index}`,
          category: 'Plan Anual',
          owner: responsible,
          severity: upcoming ? 'soon' : 'pending',
          title: activity,
          detail: endDate ? 'Vence el ' + endDate : 'Sin fecha de vencimiento',
          dueDate: endDate,
          standardCode: '2.4.1',
          sectionKey: `alerta-plan-${index}`,
        });
      }
    });

    const actions = (records ?? []).filter((record) => {
      if (
        record.record_type !== 'mejora' ||
        record.metadata?.plan_report === true
      )
        return false;
      const start = dateOnly(record.start_date) ?? dateOnly(record.created_at);
      return (
        !start ||
        start.slice(0, 4) === String(year) ||
        record.due_date?.startsWith(year + '-') ||
        (start.slice(0, 4) < String(year) &&
          !['completed', 'verified', 'cancelled'].includes(record.status))
      );
    });
    const severity = (date: string | null): DashboardAlertSeverity =>
      date && date < today
        ? 'overdue'
        : date && date <= soonLimit
          ? 'soon'
          : 'pending';
    const addressed = new Set<string>();
    let actionsOpen = 0,
      actionsOverdue = 0,
      actionsCompleted = 0;
    for (const action of actions) {
      if (action.status === 'cancelled') continue;
      const m = action.metadata ?? {};
      if (m.source === 'execution_review')
        addressed.add(
          JSON.stringify([m.plan_kind, m.item_id, m.execution_date]),
        );
      if (['completed', 'verified'].includes(action.status)) {
        actionsCompleted++;
        continue;
      }
      actionsOpen++;
      const dueDate = dateOnly(action.due_date);
      if (severity(dueDate) === 'overdue') actionsOverdue++;
      const owner = (
        action.employee_name ||
        action.user_name ||
        String(m.responsible ?? '')
      ).trim();
      const start = dateOnly(action.start_date) ?? dateOnly(action.created_at);
      const category =
        m.source === 'execution_review'
          ? 'Reevaluaciones'
          : m.source === 'job_relocation'
            ? 'Reubicaciones'
            : m.source === 'environmental_measurement'
              ? 'Mediciones ambientales'
              : 'Acciones';
      alerts.push({
        id: 'action-' + action.id,
        category,
        owner,
        severity: severity(dueDate),
        title: action.title,
        detail:
          (start && start.slice(0, 4) < String(year)
            ? 'Pendiente de ' + start.slice(0, 4) + ' · '
            : '') +
          (dueDate
            ? 'Revisar avance y eficacia'
            : 'Asignar fecha de seguimiento'),
        dueDate,
        standardCode: '7.1.1',
        sectionKey: 'alerta-accion-' + action.id,
        href:
          '/app/sst?' +
          new URLSearchParams({
            seccion: 'estandares',
            estandar: '7.1.1',
            tab: 'registro',
            year: start?.slice(0, 4) ?? String(year),
            accionTablero: action.id,
          }),
      });
    }
    let extraPlan = 0;
    for (const kind of ['plan', 'training'] as const) {
      const work = kind === 'plan';
      const href =
        '/app/sst?seccion=diseno&year=' +
        year +
        '&paso=' +
        (work ? 'plan' : 'capacitacion');
      for (const item of design?.[kind] ?? []) {
        const title = 'activity' in item ? item.activity : item.topic;
        const owner =
          'responsible' in item ? item.responsible : item.facilitator;
        const source = {
          id: kind + '-' + item.id,
          title,
          owner,
          href,
          standardCode: work ? '2.4.1' : '1.2.1',
          sectionKey: item.id,
        };
        if (item.status === 'executed') {
          if (work) extraPlan++;
          const review = item.execution_review;
          if (
            review?.outcome === 'ineffective' &&
            addressed.has(JSON.stringify([kind, item.id, review.date]))
          )
            continue;
          if (
            review?.outcome === 'ineffective' ||
            review?.outcome === 'inconclusive' ||
            review?.outcome === 'pending'
          ) {
            alerts.push({
              ...source,
              category: 'Reevaluaciones',
              severity: 'pending',
              dueDate: null,
              detail:
                review.outcome === 'ineffective'
                  ? 'No eficaz · Crear acción de mejora'
                  : 'Revisar eficacia · Ejecutada el ' + review.date,
            });
          }
          continue;
        }
        if (
          work &&
          planRowsSafe.some(
            (row) =>
              normalize(cellText(row.cells?.activity)) === normalize(title) &&
              normalize(cellText(row.cells?.responsible)) === normalize(owner),
          )
        )
          continue;
        const last = Math.max(0, ...item.months);
        const dueDate = last
          ? new Date(Date.UTC(year, last, 0)).toISOString().slice(0, 10)
          : null;
        const priority = severity(dueDate);
        if (work) {
          extraPlan++;
          planPending++;
          if (priority === 'overdue') planOverdue++;
          if (priority === 'soon') planUpcoming++;
        }
        alerts.push({
          ...source,
          category: work ? 'Plan Anual' : 'Capacitación',
          severity: priority,
          dueDate,
          detail: last
            ? 'Fecha estimada al cierre del último mes programado'
            : 'Sin mes programado',
        });
      }
    }

    const verifiedStatuses = new Set([
      'verificado',
      'verificada',
      'verified',
      'completed',
      'cerrado',
      'closed',
    ]);
    const criticalLevels = new Set(['intolerable', 'importante']);
    const controlStatsByAssessment = new Map<
      string,
      { pending: number; total: number }
    >();
    let verifiedControls = 0;
    let pendingControls = 0;

    for (const control of riskControls ?? []) {
      const verified = verifiedStatuses.has(normalize(control.status));
      const stats = controlStatsByAssessment.get(
        control.risk_assessment_id,
      ) ?? { pending: 0, total: 0 };
      stats.total += 1;
      if (verified) {
        verifiedControls += 1;
      } else {
        pendingControls += 1;
        stats.pending += 1;
        const dueDate = dateOnly(control.due_date);

        const isOverdue = !!dueDate && dueDate < today;
        const controlLabel =
          CONTROL_TYPE_LABELS[control.control_type] ?? control.control_type;
        alerts.push({
          id: `control-${control.id}`,
          category: 'Controles',
          owner: control.responsible ?? '',
          href:
            '/app/sst/riesgos?seccion=gtc45&anteriores=1&year=' +
            year +
            '&revisionRiesgo=' +
            control.risk_assessment_id,
          severity: severity(dueDate),
          title: `${control.hazard_name} · ${controlLabel}`,
          detail: `${
            control.description?.trim()
              ? `${control.description.trim()} · `
              : ''
          }${
            control.responsible?.trim() || 'Sin responsable asignado'
          } · ${dueDate ? (isOverdue ? 'Vencido el ' : 'Vence el ') + dueDate : 'Sin plazo'}`,
          dueDate,
          standardCode: '4.2.1',
          sectionKey: `alerta-control-${control.id}`,
        });
      }
      controlStatsByAssessment.set(control.risk_assessment_id, stats);
    }

    const matrixAssessments = riskMatrix?.assessments ?? [];
    const assessmentBase =
      matrixAssessments.length > 0
        ? matrixAssessments.map((assessment) => ({
            id: assessment.id,
            hazard: assessment.hazard_name,
            task: assessment.task,
            level: assessment.risk_level,
            score: assessment.risk_score,
          }))
        : [...controlStatsByAssessment.keys()].map((id) => {
            const control = (riskControls ?? []).find(
              (item) => item.risk_assessment_id === id,
            );
            return {
              id,
              hazard: control?.hazard_name ?? 'Riesgo',
              task: control?.task ?? '',
              level: control?.risk_level ?? '',
              score: 0,
            };
          });
    const criticalAssessments = assessmentBase.filter((assessment) =>
      criticalLevels.has(normalize(assessment.level)),
    );
    const topRisks: DashboardRiskItem[] = criticalAssessments
      .map((assessment) => {
        const stats = controlStatsByAssessment.get(assessment.id) ?? {
          pending: 0,
          total: 0,
        };
        return {
          id: assessment.id,
          hazard: assessment.hazard,
          task: assessment.task,
          level: assessment.level,
          pendingControls: stats.pending,
          totalControls: stats.total,
          score: assessment.score,
        };
      })
      .sort(
        (a, b) =>
          b.pendingControls - a.pendingControls ||
          Number(b.score) - Number(a.score),
      )
      .slice(0, 5)
      .map(({ score: _score, ...risk }) => risk);
    const criticalPending = criticalAssessments.filter(
      (assessment) =>
        (controlStatsByAssessment.get(assessment.id)?.pending ?? 0) > 0,
    ).length;
    const latestExamByEmployee = new Map<
      string,
      { name: string; date: string; next: string | null; status: string }
    >();
    for (const exam of exams ?? []) {
      if (exam.person_kind !== 'employee' || !exam.employee_id) continue;
      const date = (
        exam.performed_date ??
        exam.scheduled_date ??
        exam.created_at ??
        ''
      ).slice(0, 10);
      const current = latestExamByEmployee.get(exam.employee_id);
      if (current && current.date >= date) continue;
      latestExamByEmployee.set(exam.employee_id, {
        name: exam.employee_name,
        date,
        next: exam.next_exam_date,
        status: exam.status,
      });
    }
    for (const [employeeId, exam] of latestExamByEmployee) {
      if (
        !['finished', 'completed', 'finalizado'].includes(
          exam.status.toLowerCase(),
        )
      ) {
        continue;
      }
      const nextDate = dateOnly(exam.next);
      if (!nextDate || nextDate > soonLimit) continue;
      const isOverdue = nextDate < today;
      alerts.push({
        id: `emo-${employeeId}`,
        category: 'EMO',
        href: '/app/sst/salud?seccion=emo',
        severity: isOverdue ? 'overdue' : 'soon',
        title: `EMO de ${exam.name}`,
        detail: isOverdue
          ? `Evaluación vencida desde el ${nextDate}`
          : `Próxima evaluación el ${nextDate}`,
        dueDate: nextDate,
        standardCode: '3.1.4',
        sectionKey: `alerta-emo-${employeeId}`,
      });
    }

    for (const drill of emergency?.drills ?? []) {
      if (drill.status !== 'planned') continue;
      const date = dateOnly(drill.scheduled_date);
      if (!date || date > soonLimit) continue;
      const isOverdue = date < today;
      alerts.push({
        id: `drill-${drill.id}`,
        category: 'Emergencias',
        severity: isOverdue ? 'overdue' : 'soon',
        title: drill.title,
        detail: isOverdue
          ? `Simulacro vencido desde el ${date}`
          : `Simulacro programado para el ${date}`,
        dueDate: date,
        standardCode: '5.1.1',
        sectionKey: `alerta-simulacro-${drill.id}`,
      });
    }
    const expiringCertificates = emergency?.summary?.expiring_certificates ?? 0;
    if (expiringCertificates > 0) {
      alerts.push({
        id: 'brigade-certificates',
        category: 'Emergencias',
        severity: 'soon',
        title: `${expiringCertificates} certificación(es) de brigadista por vencer`,
        detail:
          'Revisa las vigencias de los certificados de la brigada de emergencias.',
        dueDate: null,
        standardCode: '5.1.2',
        sectionKey: 'alerta-brigada',
      });
    }

    for (const committee of committees ?? []) {
      const standardCode = committee.type === 'copasst' ? '1.1.6' : '1.1.8';
      const compliance = committee.compliance;
      const nextMeeting = dateOnly(compliance?.next_meeting_date);
      if (nextMeeting && nextMeeting <= soonLimit) {
        const isOverdue = nextMeeting < today;
        alerts.push({
          id: `committee-${committee.id}`,
          category: 'Comités',
          severity: isOverdue ? 'overdue' : 'soon',
          title: `${isOverdue ? 'Reunión vencida' : 'Próxima reunión'} de ${committee.type_label}`,
          detail: `${
            isOverdue
              ? `Reunión programada desde el ${nextMeeting}`
              : `Reunión programada para el ${nextMeeting}`
          }${
            compliance
              ? ` · ${compliance.held_meetings}/${compliance.expected_meetings} reuniones realizadas`
              : ''
          }`,
          dueDate: nextMeeting,
          standardCode,
          sectionKey: `alerta-comite-${committee.id}`,
        });
      }
      const unsignedActs = (committee.acts ?? [])
        .filter((act) => !act.file_url && !act.file_path)
        .sort((a, b) => String(b.act_date).localeCompare(String(a.act_date)));
      if (unsignedActs.length > 0) {
        const listed = unsignedActs
          .slice(0, 3)
          .map((act) => act.act_number)
          .filter(Boolean);
        alerts.push({
          id: `committee-acts-${committee.id}`,
          category: 'Comités',
          severity: 'pending',
          title: `${unsignedActs.length} acta(s) de ${committee.type_label} sin PDF firmado`,
          detail: `${
            listed.length > 0 ? `Actas: ${listed.join(', ')}. ` : ''
          }Firma y carga el PDF en el módulo de comités.`,
          dueDate: null,
          standardCode,
          sectionKey: `alerta-actas-${committee.id}`,
        });
      }
      if (
        compliance?.period_ended &&
        compliance.held_meetings < compliance.expected_meetings
      ) {
        const missing = compliance.expected_meetings - compliance.held_meetings;
        alerts.push({
          id: `committee-meetings-${committee.id}`,
          category: 'Comités',
          severity: 'pending',
          title: `${missing} reunión(es) pendientes de ${committee.type_label}`,
          detail: `Periodo finalizado con ${compliance.held_meetings} de ${compliance.expected_meetings} reuniones realizadas.`,
          dueDate: null,
          standardCode,
          sectionKey: `alerta-reuniones-${committee.id}`,
        });
      }
    }

    for (const item of auditItems ?? []) {
      if (item.latest_status !== 'issued') continue;
      const dueDate = dateOnly(item.latest_due_date);
      const isOverdue = Boolean(dueDate && dueDate < today);
      const isSoon = Boolean(dueDate && !isOverdue && dueDate <= soonLimit);
      const resultLabel =
        AUDIT_RESULT_LABELS[item.latest_result ?? ''] ?? 'Hallazgo';
      alerts.push({
        id: `audit-${item.code}`,
        category: 'Auditoría',
        severity: isOverdue ? 'overdue' : isSoon ? 'soon' : 'pending',
        title: `Recomendación de auditoría · ${item.code}`,
        detail: `${resultLabel}${
          item.latest_audit_date
            ? ` · Auditoría del ${dateOnly(item.latest_audit_date) ?? item.latest_audit_date}`
            : ''
        } · ${
          item.latest_recommendation?.trim() ||
          'Revisa el hallazgo y cierra la recomendación.'
        }`,
        dueDate,
        standardCode: item.code,
        sectionKey: `alerta-auditoria-${item.code}`,
      });
    }

    const reviewItem = (assessmentItems ?? []).find(
      (item) => item.code === '6.1.3',
    );
    const reviewStatus = reviewItem?.status ?? null;
    const reviewDueDate = dateOnly(reviewItem?.due_date);
    const reviewResponsible = reviewItem?.responsible?.trim() || null;
    if (
      reviewItem &&
      !['compliant', 'not_applicable'].includes(reviewItem.status)
    ) {
      const isOverdue = Boolean(reviewDueDate && reviewDueDate < today);
      const isSoon = Boolean(
        reviewDueDate && !isOverdue && reviewDueDate <= soonLimit,
      );
      alerts.push({
        id: 'management-review',
        category: 'Alta dirección',
        owner: reviewResponsible ?? '',
        severity: isOverdue ? 'overdue' : isSoon ? 'soon' : 'pending',
        title: 'Revisión por la alta dirección pendiente',
        detail: `Estado del estándar 6.1.3: ${
          REVIEW_STATUS_LABELS[reviewItem.status]
        }${reviewResponsible ? ` · ${reviewResponsible}` : ''}${
          reviewDueDate ? ` · Fecha compromiso ${reviewDueDate}` : ''
        }`,
        dueDate: reviewDueDate,
        standardCode: '6.1.3',
        sectionKey: 'alerta-revision-direccion',
      });
    }

    if (assessment?.status === 'finalized') {
      const finalizedDate = dateOnly(assessment.finalized_at);
      const rating = assessment.rating ?? null;
      const progressMonths =
        rating === 'critico'
          ? 3
          : rating === 'moderadamente_aceptable'
            ? 6
            : null;
      const progressDue =
        finalizedDate && progressMonths
          ? addMonthsIso(finalizedDate, progressMonths)
          : null;
      const finalMonth = finalizedDate
        ? Number(finalizedDate.slice(5, 7))
        : null;
      const julyYear = finalMonth != null && finalMonth < 7 ? year : year + 1;
      const julyDue = `${julyYear}-07-31`;
      const reportObligations: Array<{
        kind: string;
        title: string;
        detail: string;
        required: boolean;
        dueDate: string | null;
      }> = [
        {
          kind: 'arl_submission',
          title: 'Radicación de autoevaluación y plan a la ARL',
          detail:
            'Remite copia de la autoevaluación y del plan de mejoramiento a la ARL.',
          required: true,
          dueDate: progressDue ?? julyDue,
        },
        {
          kind: 'arl_progress',
          title: `Reporte de avances a la ARL (${progressMonths ?? 0} meses)`,
          detail:
            'Envía el reporte de avances del plan dentro del plazo del artículo 28.',
          required: rating !== 'aceptable',
          dueDate: progressDue,
        },
        {
          kind: 'july_progress',
          title: 'Informe de avances de julio',
          detail:
            'Rinde el informe anual de avance del plan de mejoramiento en el mes de julio.',
          required: true,
          dueDate: julyDue,
        },
      ];
      for (const obligation of reportObligations) {
        if (!obligation.required) continue;
        const record = (records ?? []).find(
          (item) =>
            item.metadata?.plan_report === true &&
            String(item.metadata?.report_kind ?? '') === obligation.kind &&
            Number(item.metadata?.year ?? year) === year,
        );
        const sentValue = record?.metadata?.sent_date;
        const sentDate = dateOnly(
          typeof sentValue === 'string' ? sentValue : null,
        );
        if (sentDate) continue;
        const dueDate = dateOnly(record?.due_date) ?? obligation.dueDate;
        const isOverdue = Boolean(dueDate && dueDate < today);
        const isSoon = Boolean(dueDate && !isOverdue && dueDate <= soonLimit);
        alerts.push({
          id: `plan-report-${obligation.kind}`,
          category: 'Plan de mejoramiento',
          severity: isOverdue ? 'overdue' : isSoon ? 'soon' : 'pending',
          title: obligation.title,
          detail: `${obligation.detail}${
            dueDate
              ? ` Fecha límite: ${dueDate}.`
              : ' Sin fecha límite registrada.'
          }`,
          dueDate,
          standardCode: '7.1.4',
          sectionKey: `alerta-plan-report-${obligation.kind}`,
        });
      }
    }

    const openCourseItems = (courseItems ?? []).filter(
      (item) => item.course.status !== 'approved',
    );
    if (openCourseItems.length > 0) {
      const names = openCourseItems
        .slice(0, 3)
        .map((item) => item.employee_name)
        .filter(Boolean);
      const missingNames = openCourseItems.length - names.length;
      const summaryParts = [
        `${courseSummary?.pending ?? 0} pendientes`,
        `${courseSummary?.uploaded ?? 0} cargados por revisar`,
        `${courseSummary?.rejected ?? 0} rechazados`,
      ];
      alerts.push({
        id: 'courses-pending',
        category: 'Capacitación',
        severity: 'pending',
        title: `Curso de 50 horas: ${openCourseItems.length} persona(s) sin certificado aprobado`,
        detail: `${
          names.length > 0
            ? `${names.join(', ')}${missingNames > 0 ? ` y ${missingNames} más` : ''}. `
            : ''
        }${summaryParts.join(' · ')}.`,
        dueDate: null,
        standardCode: '1.2.3',
        sectionKey: 'alerta-curso-50h',
      });
    }
    for (const item of courseItems ?? []) {
      if (item.course.status !== 'approved') continue;
      const expires = dateOnly(item.course.expires_at);
      if (!expires || expires > soonLimit) continue;
      const isOverdue = expires < today;
      alerts.push({
        id: `course-${item.employee_id}`,
        category: 'Capacitación',
        severity: isOverdue ? 'overdue' : 'soon',
        title: `Certificado de 50 horas de ${item.employee_name}`,
        detail: `${
          isOverdue
            ? `Certificado aprobado vencido desde el ${expires}`
            : `Certificado aprobado vence el ${expires}`
        }${item.position_name ? ` · ${item.position_name}` : ''}`,
        dueDate: expires,
        standardCode: '1.2.3',
        sectionKey: `alerta-curso-${item.employee_id}`,
      });
    }

    const evidenceSafe = (evidenceItems ?? []).filter((item) =>
      Boolean(item.file_path),
    );
    const documentsWithPdf = REQUIRED_DOCUMENTS.filter((requirement) =>
      evidenceSafe.some((evidence) =>
        requirement.standardCodes.includes(evidence.standard_code),
      ),
    ).length;
    const documentsWithoutPdf = REQUIRED_DOCUMENTS.length - documentsWithPdf;
    if (documentsWithoutPdf > 0) {
      alerts.push({
        id: 'documents-unsigned',
        category: 'Documentos',
        severity: 'pending',
        title: `${documentsWithoutPdf} de ${REQUIRED_DOCUMENTS.length} documentos sin PDF firmado`,
        detail:
          'Faltan PDF firmados de los documentos del artículo 2.2.4.6.12. Abre Documentos del SG-SST para revisar el detalle por documento y estándar.',
        dueDate: null,
        standardCode: '2.5.1',
        sectionKey: 'alerta-documentos',
      });
    }

    const severityWeight: Record<DashboardAlertSeverity, number> = {
      overdue: 0,
      soon: 1,
      pending: 2,
    };
    alerts.sort((a, b) => {
      const severityDiff =
        severityWeight[a.severity] - severityWeight[b.severity];
      if (severityDiff !== 0) return severityDiff;
      const dateDiff = (a.dueDate ?? '9999-12-31').localeCompare(
        b.dueDate ?? '9999-12-31',
      );
      if (dateDiff !== 0) return dateDiff;
      const categoryDiff = a.category.localeCompare(b.category, 'es');
      if (categoryDiff !== 0) return categoryDiff;
      return a.title.localeCompare(b.title, 'es');
    });

    const alertCounts = {
      overdue: alerts.filter((item) => item.severity === 'overdue').length,
      soon: alerts.filter((item) => item.severity === 'soon').length,
      pending: alerts.filter((item) => item.severity === 'pending').length,
    };

    return {
      alerts,
      alertCounts,
      plan: {
        total: planRowsSafe.length + extraPlan,
        pending: planPending,
        overdue: planOverdue,
        upcoming: planUpcoming,
      },
      actions: {
        open: actionsOpen,
        overdue: actionsOverdue,
        completed: actionsCompleted,
      },
      risks: {
        assessments: assessmentBase.length,
        critical: criticalAssessments.length,
        criticalPending,
        pendingControls,
        verifiedControls,
        topRisks,
      },
      audit: {
        audited: auditSummary?.audited ?? 0,
        conformes: auditSummary?.conformes ?? 0,
        noConformes: auditSummary?.no_conformes ?? 0,
        observations: auditSummary?.observations ?? 0,
        openRecommendations: auditSummary?.open_recommendations ?? 0,
      },
      review: {
        status: reviewStatus,
        dueDate: reviewDueDate,
        responsible: reviewResponsible,
      },
      courses: {
        total: courseSummary?.total ?? (courseItems ?? []).length,
        approved: courseSummary?.approved ?? 0,
        pending: courseSummary?.pending ?? 0,
        uploaded: courseSummary?.uploaded ?? 0,
        rejected: courseSummary?.rejected ?? 0,
      },
      documents: {
        requirements: REQUIRED_DOCUMENTS.length,
        withPdf: documentsWithPdf,
        withoutPdf: documentsWithoutPdf,
      },
    };
  }, [
    assessment,
    assessmentItems,
    auditItems,
    auditSummary,
    committees,
    courseItems,
    courseSummary,
    emergency,
    evidenceItems,
    exams,
    design,
    planRows,
    records,
    riskControls,
    riskMatrix,
    year,
  ]);

  return { ...attention, isLoading, isError };
}
