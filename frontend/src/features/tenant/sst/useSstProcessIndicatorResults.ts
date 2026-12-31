import { colombiaDay, currentYear as colombiaCurrentYear } from '../../../lib/year';
import { useMemo } from 'react';
import {
  useGetAllRiskControlsQuery,
  useGetCommitteesQuery,
  useGetEmergencyOverviewQuery,
  useGetEmoExamsQuery,
  useGetEmoRecommendationsQuery,
  useGetEppDeliveriesQuery,
  useGetHygieneConfigQuery,
  useGetHygieneMeasurementsQuery,
  useGetRelocationsQuery,
  useGetSstAccountabilityQuery,
  useGetSstCourseRosterQuery,
  useGetSstManagementRecordsQuery,
  useGetSstStandardWorkspaceQuery,
  type SstManagementRecord,
  type SstMatrixRow,
  type SstSelfAssessmentItem,
} from '../../api/tenantApi';
import { eventType, monthLabel } from './indicatorData';
import { cellNumberOrNull, cellText } from './indicatorSync';

export interface ProcessIndicatorMetric {
  result: number | null;
  detail: string;
  analysis: string;
}

export interface SstProcessIndicatorResultsResult {
  metrics: Record<string, ProcessIndicatorMetric>;
  resultMetrics: Record<string, ProcessIndicatorMetric>;
  monthlyMetrics: Record<string, ProcessIndicatorMetric>;
  isLoading: boolean;
  isError: boolean;
}

function ratio(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator)) {
    return null;
  }
  if (denominator <= 0) return null;
  return Math.round((numerator / denominator) * 10000) / 100;
}

function metric(
  result: number | null,
  detail: string,
  method: string,
): ProcessIndicatorMetric {
  return {
    result,
    detail,
    analysis:
      result == null
        ? `${detail}. Sin datos suficientes para calcular el indicador.`
        : `${detail}. ${method}`,
  };
}

function metaText(record: SstManagementRecord, key: string): string {
  const value = record.metadata?.[key];
  return typeof value === 'string' ? value.trim() : '';
}

function recordEventYear(record: SstManagementRecord): number | null {
  const date = record.start_date ?? record.created_at.slice(0, 10);
  const year = Number(date.slice(0, 4));
  return Number.isFinite(year) ? year : null;
}

function addBusinessDays(dateValue: string, days: number): string | null {
  const date = new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  let remaining = days;
  while (remaining > 0) {
    date.setDate(date.getDate() + 1);
    const day = date.getDay();
    if (day !== 0 && day !== 6) remaining -= 1;
  }
  return date.toISOString().slice(0, 10);
}

function reportDateFor(record: SstManagementRecord): string {
  return (
    metaText(record, 'report_date') ||
    metaText(record, 'reported_at') ||
    record.signed_date ||
    record.created_at.slice(0, 10)
  );
}

function reportDeadlineFor(record: SstManagementRecord): string | null {
  const deadline = metaText(record, 'report_deadline');
  if (deadline) return deadline;
  const eventDate = record.start_date ?? record.created_at.slice(0, 10);
  return addBusinessDays(eventDate, 2);
}

function isAtelEventRecord(record: SstManagementRecord): boolean {
  if (record.record_type !== 'atel') return false;
  return eventType(record) !== null;
}

function isAtelTrackedEvent(record: SstManagementRecord): boolean {
  return isAtelEventRecord(record) && eventType(record) !== null;
}

function recordMonthKey(record: SstManagementRecord): string {
  const date = record.start_date || record.created_at.slice(0, 10);
  return date.slice(0, 7);
}

export function useSstProcessIndicatorResults(
  year: number,
  assessmentItems: SstSelfAssessmentItem[] | undefined,
  enabled = true,
  monthKey?: string | null,
): SstProcessIndicatorResultsResult {
  const accountabilityQuery = useGetSstAccountabilityQuery(
    { year },
    { skip: !enabled },
  );
  const planQuery = useGetSstStandardWorkspaceQuery(
    {
      code: '2.4.1',
      year,
    },
    { skip: !enabled },
  );
  const legalQuery = useGetSstStandardWorkspaceQuery(
    { code: '2.7.1', year },
    { skip: !enabled },
  );
  const objectivesQuery = useGetSstStandardWorkspaceQuery(
    { code: '2.2.1', year },
    { skip: !enabled },
  );
  const auditWorkspaceQuery = useGetSstStandardWorkspaceQuery(
    { code: '6.1.2', year },
    { skip: !enabled },
  );
  const coursesQuery = useGetSstCourseRosterQuery({ year }, { skip: !enabled });
  const riskControlsQuery = useGetAllRiskControlsQuery(undefined, {
    skip: !enabled,
  });
  const eppDeliveriesQuery = useGetEppDeliveriesQuery({}, { skip: !enabled });
  const emoExamsQuery = useGetEmoExamsQuery({}, { skip: !enabled });
  const committeesQuery = useGetCommitteesQuery({ year }, { skip: !enabled });
  const emergencyQuery = useGetEmergencyOverviewQuery(undefined, {
    skip: !enabled,
  });
  const hygieneConfigQuery = useGetHygieneConfigQuery(undefined, {
    skip: !enabled,
  });
  const hygieneMeasurementsQuery = useGetHygieneMeasurementsQuery(
    { year },
    { skip: !enabled },
  );
  const recordsQuery = useGetSstManagementRecordsQuery(
    {},
    { skip: !enabled },
  );
  const relocationsQuery = useGetRelocationsQuery(undefined, {
    skip: !enabled,
  });
  const recommendationsQuery = useGetEmoRecommendationsQuery({}, {
    skip: !enabled,
  });

  const accountability = accountabilityQuery.currentData;
  const planRows = planQuery.currentData?.record?.payload?.matrix_rows;
  const legalRows = legalQuery.currentData?.record?.payload?.matrix_rows as
    | SstMatrixRow[]
    | undefined;
  const objectiveRows = objectivesQuery.currentData?.record?.payload?.matrix_rows as
    | SstMatrixRow[]
    | undefined;
  const auditRows = auditWorkspaceQuery.currentData?.record?.payload?.matrix_rows as
    | SstMatrixRow[]
    | undefined;
  const relocations = relocationsQuery.data?.items;
  const recommendations = recommendationsQuery.data?.items;
  const courseSummary = coursesQuery.currentData?.summary;
  const riskControls = riskControlsQuery.data?.items;
  const eppDeliveries = eppDeliveriesQuery.data?.items;
  const emoExams = emoExamsQuery.data?.items;
  const committees = committeesQuery.currentData?.items;
  const emergency = emergencyQuery.data;
  const hygieneConfig = hygieneConfigQuery.data?.items;
  const hygieneMeasurements = hygieneMeasurementsQuery.currentData?.items;
  const managementRecords = recordsQuery.data?.items;

  const computed = useMemo(() => {
    const workersCount = accountability?.workers.count ?? 0;
    const currentYear = colombiaCurrentYear;
    const today = colombiaDay();
    const periodCutoff =
      year < currentYear ? `${year}-12-31` : today;
    const out: Record<string, ProcessIndicatorMetric> = {};

    // 1. Cumplimiento del Plan Anual de Trabajo (matriz 2.4.1).
    const planRowsSafe = Array.isArray(planRows)
      ? (planRows as SstMatrixRow[])
      : [];
    const planStatuses = planRowsSafe.map((row) =>
      cellText(row.cells?.status).toLowerCase(),
    );
    const planCancelled = planStatuses.filter((value) =>
      value.startsWith('cancel'),
    ).length;
    const planDone = planStatuses.filter((value) =>
      [
        'cumplida',
        'cumplido',
        'ejecutada',
        'ejecutado',
        'completada',
        'completado',
      ].includes(value),
    ).length;
    const planTotal = planStatuses.length - planCancelled;
    out['Cumplimiento del Plan Anual de Trabajo'] = metric(
      ratio(planDone, planTotal),
      `${planDone} de ${planTotal} actividades del Plan Anual cumplidas`,
      'La meta se cumple cuando todas las actividades no canceladas están cumplidas.',
    );

    // 2. Cobertura de capacitación (roster de cursos).
    const courseTotal = courseSummary?.total ?? 0;
    const courseApproved = courseSummary?.approved ?? 0;
    out['Cobertura de capacitación'] = metric(
      ratio(courseApproved, courseTotal),
      `${courseApproved} de ${courseTotal} trabajadores programados con curso aprobado`,
      'La meta se cumple al 90 % de cobertura.',
    );

    // 3. Intervención de riesgos prioritarios (controles de la GTC 45).
    const controlsByAssessment = new Map<string, boolean>();
    for (const control of riskControls ?? []) {
      const id = control.risk_assessment_id;
      if (!id) continue;
      const evaluationDate = (control.evaluation_date ?? '').slice(0, 10);
      if (evaluationDate && evaluationDate > periodCutoff) continue;
      const verifiedStatus =
        control.status === 'verificado' ||
        control.status === 'verificada' ||
        control.status === 'completed';
      const verifiedAt = control.verified_at?.slice(0, 10) ?? null;
      const verifiedForPeriod = verifiedStatus
        ? verifiedAt
          ? verifiedAt <= periodCutoff
          : year >= currentYear
        : false;
      controlsByAssessment.set(
        id,
        (controlsByAssessment.get(id) ?? false) || verifiedForPeriod,
      );
    }
    const riskTotal = controlsByAssessment.size;
    const riskVerified = [...controlsByAssessment.values()].filter(Boolean).length;
    out['Intervención de riesgos prioritarios'] = metric(
      ratio(riskVerified, riskTotal),
      riskTotal > 0
        ? `${riskVerified} de ${riskTotal} riesgos priorizados con control verificado en ${year}`
        : `Sin riesgos priorizados con controles registrados en ${year}`,
      'Cuenta un riesgo priorizado como intervenido cuando tiene al menos un control verificado dentro del periodo.',
    );

    // 4. Cobertura de EPP (entregas completadas / trabajadores activos).
    const deliveredWorkers = new Set(
      (eppDeliveries ?? [])
        .filter(
          (delivery) =>
            ['completada', 'completed', 'aceptada'].includes(
              delivery.status.toLowerCase(),
            ) &&
            delivery.delivered_at.startsWith(`${year}-`),
        )
        .map((delivery) => delivery.employee_id)
        .filter(Boolean),
    );
    out['Cobertura de EPP'] = metric(
      ratio(deliveredWorkers.size, workersCount),
      `${deliveredWorkers.size} de ${workersCount} trabajadores activos con entrega de EPP completada`,
      'La meta se cumple al 100 % de los trabajadores activos.',
    );

    // 5. Cobertura de EMO (trabajadores con evaluación vigente en el periodo).
    const latestExamByEmployee = new Map<
      string,
      { status: string; date: string; next: string | null }
    >();
    for (const exam of emoExams ?? []) {
      if (exam.person_kind !== 'employee' || !exam.employee_id) continue;
      const candidateDate = (
        exam.performed_date ??
        exam.scheduled_date ??
        exam.created_at ??
        ''
      ).slice(0, 10);
      if (!candidateDate || candidateDate > periodCutoff) continue;
      const current = latestExamByEmployee.get(exam.employee_id);
      const currentDate = current?.date ?? '';
      const currentNext = current?.next ?? '';
      if (
        !current ||
        candidateDate > currentDate ||
        (candidateDate === currentDate &&
          (exam.next_exam_date ?? '') > currentNext)
      ) {
        latestExamByEmployee.set(exam.employee_id, {
          status: exam.status,
          date: candidateDate,
          next: exam.next_exam_date,
        });
      }
    }
    const validEmoWorkers = [...latestExamByEmployee.values()].filter(
      (exam) =>
        ['finished', 'completed', 'finalizado'].includes(
          exam.status.toLowerCase(),
        ) &&
        (!exam.next || exam.next >= periodCutoff),
    ).length;
    const coveredEmoWorkers = Math.min(validEmoWorkers, workersCount);
    out['Cobertura de EMO'] = metric(
      ratio(coveredEmoWorkers, workersCount),
      `${coveredEmoWorkers} de ${workersCount} trabajadores con EMO vigente en ${year}${
        validEmoWorkers > workersCount
          ? ` (${validEmoWorkers} EMO vigentes en el registro)`
          : ''
      }`,
      'Cuenta el último examen finalizado de cada trabajador con corte al periodo cuando su próxima evaluación no está vencida. La cobertura se limita al 100 % de los trabajadores activos.',
    );

    // 6 y 7. Inspecciones y mantenimiento (registros de gestión).
    const inspeccion = accountability?.management.by_type?.inspeccion;
    out['Cumplimiento de inspecciones'] = metric(
      inspeccion ? ratio(inspeccion.completed, inspeccion.total) : null,
      inspeccion
        ? `${inspeccion.completed} de ${inspeccion.total} inspecciones completadas`
        : 'Sin registros de inspección',
      'Se calcula sobre los registros de gestión de tipo inspección.',
    );
    const mantenimiento = accountability?.management.by_type?.mantenimiento;
    out['Cumplimiento de mantenimiento'] = metric(
      mantenimiento
        ? ratio(mantenimiento.completed, mantenimiento.total)
        : null,
      mantenimiento
        ? `${mantenimiento.completed} de ${mantenimiento.total} mantenimientos completados`
        : 'Sin registros de mantenimiento',
      'Se calcula sobre los registros de gestión de tipo mantenimiento.',
    );

    // 8, 14 y 15. Registros AT/EL y SVE.
    const atelEvents = (managementRecords ?? []).filter(
      (record) =>
        isAtelTrackedEvent(record) && recordEventYear(record) === year,
    );
    const onTimeReports = atelEvents.filter((record) => {
      const reported = reportDateFor(record);
      const deadline = reportDeadlineFor(record);
      return Boolean(reported && deadline && reported <= deadline);
    }).length;
    out['Oportunidad en el reporte de AT/EL'] = metric(
      ratio(onTimeReports, atelEvents.length),
      `${onTimeReports} de ${atelEvents.length} eventos reportados dentro de 2 días hábiles`,
      'Usa report_date (o la fecha de firma/creación si falta) frente a report_deadline.',
    );

    const investigatedOnTime = atelEvents.filter((record) => {
      const investigated = metaText(record, 'investigation_date');
      const deadline = metaText(record, 'investigation_deadline');
      return Boolean(investigated && deadline && investigated <= deadline);
    }).length;
    out['Investigación de incidentes, AT y EL dentro de los plazos'] = metric(
      ratio(investigatedOnTime, atelEvents.length),
      `${investigatedOnTime} de ${atelEvents.length} eventos investigados dentro del plazo`,
      'Compara investigation_date con investigation_deadline.',
    );

    const sveRecords = (managementRecords ?? []).filter(
      (record) =>
        record.record_type === 'otro' &&
        recordEventYear(record) === year &&
        record.metadata?.sve === true &&
        typeof record.metadata?.sve_program === 'string' &&
        record.metadata.sve_program.trim().length > 0,
    );
    const sveCompleted = sveRecords.filter((record) =>
      ['completed', 'verified'].includes(record.status),
    ).length;
    out['Desarrollo de programas de vigilancia epidemiológica'] = metric(
      ratio(sveCompleted, sveRecords.length),
      `${sveCompleted} de ${sveRecords.length} registros SVE completados`,
      'Cuenta registros SVE en estado completado o verificado.',
    );

    // 9. Ejecución presupuestal.
    const budget = accountability?.budget;
    out['Ejecución presupuestal SST'] = metric(
      budget ? budget.execution_pct : null,
      budget
        ? `$${Number(budget.executed_total).toLocaleString('es-CO')} ejecutados de $${Number(budget.approved_total).toLocaleString('es-CO')} aprobados`
        : 'Sin presupuesto SST registrado',
      'Usa la ejecución presupuestal consolidada del año.',
    );

    // 10. Participación del COPASST.
    const copasst = (committees ?? []).find(
      (committee) => committee.type === 'copasst',
    );
    const expectedMeetings = copasst?.compliance.expected_meetings ?? 0;
    const heldMeetings = copasst?.compliance.held_meetings ?? 0;
    out['Participación del COPASST'] = metric(
      ratio(heldMeetings, expectedMeetings),
      `${heldMeetings} de ${expectedMeetings} reuniones del COPASST realizadas`,
      'Cuenta las reuniones registradas en el módulo de comités.',
    );

    // 11. Evaluación inicial.
    const evaluacionInicial =
      accountability?.management.by_type?.evaluacion_inicial;
    out['Actualización de la evaluación inicial (línea base)'] = metric(
      evaluacionInicial
        ? ratio(evaluacionInicial.completed, evaluacionInicial.total)
        : null,
      evaluacionInicial
        ? `${evaluacionInicial.completed} de ${evaluacionInicial.total} actualizaciones de la evaluación inicial completadas`
        : 'Sin registros de evaluación inicial',
      'Se calcula sobre los registros de gestión tipo evaluación inicial.',
    );

    // 12. Cierre de acciones.
    const improvements = accountability?.management.improvements;
    out['Cierre de acciones preventivas, correctivas y de mejora'] = metric(
      improvements ? ratio(improvements.completed, improvements.total) : null,
      improvements
        ? `${improvements.completed} de ${improvements.total} acciones completadas`
        : 'Sin acciones registradas',
      'Se calcula sobre los registros de gestión tipo mejora.',
    );

    // 13. Mediciones ambientales (factores habilitados con medición).
    const enabledFactors = (hygieneConfig ?? [])
      .filter((item) => item.enabled)
      .map((item) => item.code);
    const measuredFactors = new Set(
      (hygieneMeasurements ?? []).map((item) => item.factor),
    );
    const coveredFactors = enabledFactors.filter((code) =>
      measuredFactors.has(code),
    ).length;
    out['Ejecución de mediciones ambientales ocupacionales'] = metric(
      ratio(coveredFactors, enabledFactors.length),
      `${coveredFactors} de ${enabledFactors.length} factores ambientales habilitados con medición ejecutada`,
      'Cuenta los factores habilitados en Higiene ocupacional que tienen al menos una medición en el año.',
    );

    // 16. Registro estadístico (estándar 3.2.3).
    const statisticalItem = (assessmentItems ?? []).find(
      (item) => item.code === '3.2.3',
    );
    const statisticalResult = statisticalItem
      ? statisticalItem.weight > 0
        ? ratio(statisticalItem.score, statisticalItem.weight)
        : statisticalItem.status === 'compliant'
          ? 100
          : null
      : null;
    out['Actualización del registro estadístico de AT, EL, incidentes y ausentismo'] =
      metric(
        statisticalResult,
        statisticalItem
          ? `Estándar 3.2.3 con ${statisticalItem.status === 'compliant' ? 'cumplimiento' : 'avance'} de ${statisticalResult == null ? '0' : statisticalResult.toFixed(2)} %`
          : 'Sin calificación del estándar 3.2.3',
        'Toma el puntaje ponderado del estándar 3.2.3 en la autoevaluación.',
      );

    // 17. Plan de emergencias (simulacros).
    const periodDrills = (emergency?.drills ?? []).filter((drill) => {
      const drillDate = (
        drill.scheduled_date ??
        drill.executed_at ??
        ''
      ).slice(0, 10);
      return drillDate.startsWith(`${year}-`);
    });
    const drillTotal = periodDrills.length;
    const drillExecuted = periodDrills.filter(
      (drill) => drill.status === 'executed' || Boolean(drill.executed_at),
    ).length;
    out['Ejecución del plan de prevención y atención de emergencias'] = metric(
      ratio(drillExecuted, drillTotal),
      `${drillExecuted} de ${drillTotal} simulacros ejecutados`,
      'Cuenta los simulacros ejecutados sobre los programados en el módulo de emergencias.',
    );

    // 18. Conservación documental.
    const archivo = accountability?.management.by_type?.archivo;
    let archiveResult: number | null = null;
    let archiveDetail = 'Sin registros de archivo y retención documental';
    if (archivo) {
      archiveResult = ratio(archivo.completed, archivo.total);
      archiveDetail = `${archivo.completed} de ${archivo.total} actividades de archivo y retención completadas`;
    } else {
      const archiveItem = (assessmentItems ?? []).find(
        (item) => item.code === '2.5.1',
      );
      if (archiveItem) {
        archiveResult =
          archiveItem.weight > 0
            ? ratio(archiveItem.score, archiveItem.weight)
            : archiveItem.status === 'compliant'
              ? 100
              : null;
        archiveDetail = `Estándar 2.5.1 con avance de ${archiveResult == null ? '0' : archiveResult.toFixed(2)} %`;
      }
    }
    out['Conservación y retención documental'] = metric(
      archiveResult,
      archiveDetail,
      'Se calcula sobre las actividades de archivo y retención del SG-SST.',
    );

    // Resultados complementarios del Decreto 1072 (art. 2.2.4.6.22).
    const resultOut: Record<string, ProcessIndicatorMetric> = {};
    const assessmentFallback = (
      code: string,
      label: string,
    ): ProcessIndicatorMetric | null => {
      const item = (assessmentItems ?? []).find((entry) => entry.code === code);
      if (!item || item.weight <= 0 || item.status === 'not_applicable') {
        return null;
      }
      const value = ratio(item.score, item.weight);
      if (value == null) return null;
      return metric(
        value,
        `Estándar ${code} (${label}) con ${value.toFixed(2)} % en la autoevaluación`,
        'Sin registros específicos del periodo; se toma el avance del estándar en la autoevaluación.',
      );
    };

    // 1. Matriz legal 2.7.1: requisitos cumplidos / aplicables.
    const legalApplicable = (legalRows ?? []).filter((row) => {
      const compliance = cellText(row.cells?.compliance).toLowerCase();
      return compliance.length > 0 && compliance !== 'no aplica';
    });
    const legalCompliant = legalApplicable.filter((row) =>
      cellText(row.cells?.compliance).toLowerCase().startsWith('cumple'),
    ).length;
    resultOut['Cumplimiento de requisitos normativos aplicables'] =
      legalApplicable.length > 0
        ? metric(
            ratio(legalCompliant, legalApplicable.length),
            `${legalCompliant} de ${legalApplicable.length} requisitos legales aplicables cumplidos`,
            'Cuenta las filas de la matriz legal 2.7.1 en estado Cumple sobre las aplicables (excluye No aplica).',
          )
        : (assessmentFallback('2.7.1', 'Matriz legal') ??
          metric(
            null,
            'Sin requisitos evaluados en la matriz legal 2.7.1',
            'Registra las normas aplicables y su cumplimiento en 2.7.1.',
          ));

    // 2. Objetivos 2.2.1: objetivos alcanzados / definidos.
    const objectiveRowsSafe = (objectiveRows ?? []).filter(
      (row) =>
        Boolean(cellText(row.cells?.indicator)) ||
        Boolean(cellText(row.cells?.objective)),
    );
    const objectiveAchieved = objectiveRowsSafe.filter((row) => {
      const goal = cellNumberOrNull(row.cells?.goal);
      const result = cellNumberOrNull(row.cells?.result);
      if (goal != null && result != null) return result >= goal;
      const status = cellText(row.cells?.status).toLowerCase();
      return ['cumplid', 'alcanzad', 'lograd', 'cerrad'].some((token) =>
        status.startsWith(token),
      );
    }).length;
    resultOut['Cumplimiento de objetivos de SST'] =
      objectiveRowsSafe.length > 0
        ? metric(
            ratio(objectiveAchieved, objectiveRowsSafe.length),
            `${objectiveAchieved} de ${objectiveRowsSafe.length} objetivos alcanzados`,
            'Compara resultado y meta de cada fila de objetivos 2.2.1; sin resultado numérico cuenta el estado Cumplido, Alcanzado o Logrado.',
          )
        : (assessmentFallback('2.2.1', 'Objetivos del SG-SST') ??
          metric(
            null,
            'Sin objetivos registrados en 2.2.1',
            'Registra los objetivos, sus metas y resultados en 2.2.1.',
          ));

    // 3. Resultado del Plan Anual de Trabajo (misma fuente 2.4.1).
    const planMetric = out['Cumplimiento del Plan Anual de Trabajo'];
    resultOut['Cumplimiento del Plan Anual de Trabajo (resultado)'] =
      planMetric.result != null
        ? planMetric
        : (assessmentFallback('2.4.1', 'Plan Anual de Trabajo') ?? planMetric);

    // 4. Auditoría 6.1.2: no conformidades cerradas / detectadas.
    const auditFindingsRows = (auditRows ?? []).filter(
      (row) => cellText(row.cells?.findings).length > 0,
    );
    const auditClosedRows = auditFindingsRows.filter((row) =>
      cellText(row.cells?.status).toLowerCase().startsWith('cerrad'),
    ).length;
    resultOut['Cierre de no conformidades del plan anual'] =
      auditFindingsRows.length > 0
        ? metric(
            ratio(auditClosedRows, auditFindingsRows.length),
            `${auditClosedRows} de ${auditFindingsRows.length} no conformidades de auditoría cerradas`,
            'Cuenta las filas con hallazgos de la matriz de auditoría 6.1.2 en estado Cerrada.',
          )
        : (assessmentFallback('6.1.2', 'Auditoría anual del SG-SST') ??
          metric(
            null,
            'Sin hallazgos registrados en la auditoría 6.1.2',
            'Registra los hallazgos y su estado en la matriz 6.1.2.',
          ));

    // 5. Mejora 7.1.3: acciones cerradas con eficacia verificada.
    const improvementActions = (managementRecords ?? []).filter(
      (record) =>
        record.record_type === 'mejora' &&
        record.status !== 'cancelled' &&
        recordEventYear(record) === year,
    );
    const closedImprovements = improvementActions.filter((record) =>
      ['completed', 'verified', 'closed', 'cerrada', 'cerrado'].includes(
        record.status.toLowerCase(),
      ),
    );
    const effectiveImprovements = closedImprovements.filter(
      (record) => metaText(record, 'effectiveness').toLowerCase() === 'eficaz',
    ).length;
    resultOut['Eficacia de acciones preventivas, correctivas y de mejora'] =
      closedImprovements.length > 0
        ? metric(
            ratio(effectiveImprovements, closedImprovements.length),
            `${effectiveImprovements} de ${closedImprovements.length} acciones cerradas en ${year} con eficacia verificada`,
            'Cuenta las acciones de mejora cerradas con eficacia Eficaz sobre el total de acciones cerradas del año.',
          )
        : (assessmentFallback(
            '7.1.3',
            'Acciones preventivas, correctivas y de mejora',
          ) ??
          metric(
            null,
            `Sin acciones de mejora cerradas en ${year}`,
            'Registra acciones en el plan de mejoramiento y verifica su eficacia.',
          ));

    // 6. SVE 3.1.4: trabajadores cubiertos / trabajadores incluidos en SVE.
    const sveTargetEmployees = new Set<string>();
    const sveCoveredEmployees = new Set<string>();
    for (const record of sveRecords) {
      const employee = metaText(record, 'employee_id');
      if (!employee) continue;
      sveTargetEmployees.add(employee);
      if (['completed', 'verified'].includes(record.status)) {
        sveCoveredEmployees.add(employee);
      }
    }
    resultOut['Cumplimiento de programas de vigilancia epidemiológica'] =
      sveTargetEmployees.size > 0
        ? metric(
            ratio(sveCoveredEmployees.size, sveTargetEmployees.size),
            `${sveCoveredEmployees.size} de ${sveTargetEmployees.size} trabajadores con SVE completado en ${year}`,
            'Cuenta trabajadores únicos con al menos un registro SVE completado o verificado sobre los trabajadores incluidos en los programas SVE del año.',
          )
        : sveRecords.length > 0
          ? metric(
              ratio(sveCompleted, sveRecords.length),
              `${sveCompleted} de ${sveRecords.length} registros SVE completados`,
              'Cuenta registros SVE en estado completado o verificado.',
            )
          : (assessmentFallback(
              '3.1.4',
              'Programas de vigilancia epidemiológica',
            ) ??
            metric(
              null,
              `Sin registros SVE en ${year}`,
              'Registra los programas de vigilancia epidemiológica en el módulo SVE.',
            ));

    // 7. Rehabilitación 3.1.6: restricciones del periodo con reubicación aplicada.
    const yearStart = `${year}-01-01`;
    const yearEnd = `${year}-12-31`;
    const restrictionInYear = (item: {
      status: string;
      is_permanent: boolean;
      start_date: string | null;
      end_date: string | null;
    }) => {
      if (item.status !== 'active' && item.status !== 'expired') return false;
      if (!item.is_permanent && item.end_date && item.end_date < yearStart) {
        return false;
      }
      if (item.start_date && item.start_date > yearEnd) return false;
      return true;
    };
    const relocationInYear = (item: {
      effective_date?: string | null;
      created_at?: string | null;
    }) =>
      (item.effective_date ?? item.created_at ?? '').slice(0, 4) ===
      String(year);
    const activeRestrictions = (recommendations ?? []).filter(
      (item) => item.kind === 'restriction' && restrictionInYear(item),
    );
    const restrictionEmployees = new Set(
      activeRestrictions.map((item) => item.employee_id).filter(Boolean),
    );
    const appliedRelocations = (relocations ?? []).filter(
      (item) => item.status === 'applied' && relocationInYear(item),
    );
    const reintegratedEmployees = new Set<string>();
    for (const restriction of activeRestrictions) {
      const relocated = appliedRelocations.some(
        (item) =>
          item.employee_id === restriction.employee_id &&
          (!restriction.start_date ||
            !item.effective_date ||
            item.effective_date >= restriction.start_date),
      );
      if (relocated) reintegratedEmployees.add(restriction.employee_id);
    }
    const trackableRelocations = (relocations ?? []).filter(
      (item) => item.status !== 'cancelled' && relocationInYear(item),
    );
    resultOut['Resultados de programas de rehabilitación de la salud'] =
      restrictionEmployees.size > 0
        ? metric(
            ratio(reintegratedEmployees.size, restrictionEmployees.size),
            `${reintegratedEmployees.size} de ${restrictionEmployees.size} trabajadores con restricción activa y reubicación aplicada`,
            'Cuenta trabajadores con restricción médico-laboral activa que tienen una reubicación laboral aplicada desde el inicio de la restricción.',
          )
        : trackableRelocations.length > 0
          ? metric(
              ratio(appliedRelocations.length, trackableRelocations.length),
              `${appliedRelocations.length} de ${trackableRelocations.length} reubicaciones laborales aplicadas`,
              'Sin restricciones activas: cuenta las reubicaciones aplicadas sobre las no canceladas.',
            )
          : (assessmentFallback(
              '3.1.6',
              'Reincorporación laboral y rehabilitación',
            ) ??
            metric(
              null,
              'Sin restricciones ni reubicaciones registradas',
              'Registra recomendaciones y reubicaciones laborales en el módulo correspondiente.',
            ));

    // 8. Controles 4.1.2: controles verificados / controles implementados.
    const implementedControls = (riskControls ?? []).filter(
      (control) => control.status !== 'cancelled',
    );
    const verifiedControls = implementedControls.filter(
      (control) =>
        ['verificado', 'verificada', 'completed', 'verified', 'closed'].includes(
          control.status.toLowerCase(),
        ) || Boolean(control.verified_at),
    ).length;
    resultOut['Eficacia de medidas de control de riesgos priorizados'] =
      implementedControls.length > 0
        ? metric(
            ratio(verifiedControls, implementedControls.length),
            `${verifiedControls} de ${implementedControls.length} controles implementados verificados como eficaces`,
            'Cuenta los controles de la GTC 45 en estado verificado sobre el total de controles implementados.',
          )
        : (assessmentFallback('4.1.2', 'Medidas de control') ??
          metric(
            null,
            'Sin controles de riesgos registrados',
            'Registra controles en la matriz GTC 45.',
          ));

    // 9. Mediciones ambientales 4.1.4: factores habilitados con medición.
    resultOut[
      'Cumplimiento del cronograma de mediciones ambientales ocupacionales'
    ] =
      enabledFactors.length > 0
        ? metric(
            ratio(coveredFactors, enabledFactors.length),
            `${coveredFactors} de ${enabledFactors.length} factores habilitados con medición en el cronograma`,
            'Cuenta los factores habilitados en Higiene ocupacional con al menos una medición en el año.',
          )
        : (assessmentFallback('4.1.4', 'Mediciones ambientales') ??
          metric(
            null,
            'Sin factores de higiene habilitados',
            'Habilita los factores aplicables en Higiene ocupacional.',
          ));

    return { metrics: out, resultMetrics: resultOut };
  }, [
    accountability,
    assessmentItems,
    auditRows,
    committees,
    courseSummary,
    emoExams,
    emergency,
    eppDeliveries,
    hygieneConfig,
    hygieneMeasurements,
    legalRows,
    managementRecords,
    objectiveRows,
    planRows,
    recommendations,
    relocations,
    riskControls,
    year,
  ]);

  const { metrics, resultMetrics } = computed;

  const monthlyMetrics = useMemo(() => {
    const out: Record<string, ProcessIndicatorMetric> = {};
    if (!monthKey) return out;
    const monthText = monthLabel(monthKey);
    const monthRecords = (managementRecords ?? []).filter(
      (record) => recordMonthKey(record) === monthKey,
    );

    // Cumplimiento de inspecciones: programadas y completadas dentro del mes.
    const monthInspections = monthRecords.filter(
      (record) =>
        record.record_type === 'inspeccion' && record.status !== 'cancelled',
    );
    const completedInspections = monthInspections.filter((record) =>
      ['completed', 'verified'].includes(record.status),
    ).length;
    out['Cumplimiento de inspecciones'] = metric(
      monthInspections.length > 0
        ? ratio(completedInspections, monthInspections.length)
        : null,
      monthInspections.length > 0
        ? `${completedInspections} de ${monthInspections.length} inspecciones completadas en ${monthText}`
        : `Sin inspecciones programadas en ${monthText}`,
      'Cuenta las inspecciones del mes por fecha de inicio (o de creación si falta) en estado completado o verificado.',
    );

    // Oportunidad en el reporte e investigación de eventos AT/EL del mes.
    const monthAtelEvents = monthRecords.filter(isAtelTrackedEvent);
    const onTimeReports = monthAtelEvents.filter((record) => {
      const reported = reportDateFor(record);
      const deadline = reportDeadlineFor(record);
      return Boolean(reported && deadline && reported <= deadline);
    }).length;
    out['Oportunidad en el reporte de AT/EL'] = metric(
      monthAtelEvents.length > 0
        ? ratio(onTimeReports, monthAtelEvents.length)
        : null,
      monthAtelEvents.length > 0
        ? `${onTimeReports} de ${monthAtelEvents.length} eventos reportados dentro de 2 días hábiles en ${monthText}`
        : `Sin eventos AT/EL en ${monthText}`,
      'Usa report_date (o la fecha de firma/creación si falta) frente a report_deadline para los eventos del mes.',
    );
    const investigatedOnTime = monthAtelEvents.filter((record) => {
      const investigated = metaText(record, 'investigation_date');
      const deadline = metaText(record, 'investigation_deadline');
      return Boolean(investigated && deadline && investigated <= deadline);
    }).length;
    out['Investigación de incidentes, AT y EL dentro de los plazos'] = metric(
      monthAtelEvents.length > 0
        ? ratio(investigatedOnTime, monthAtelEvents.length)
        : null,
      monthAtelEvents.length > 0
        ? `${investigatedOnTime} de ${monthAtelEvents.length} eventos investigados dentro del plazo en ${monthText}`
        : `Sin eventos AT/EL en ${monthText}`,
      'Compara investigation_date con investigation_deadline para los eventos del mes.',
    );

    // Participación del COPASST: una reunión mensual esperada.
    const copasst = (committees ?? []).find(
      (committee) => committee.type === 'copasst',
    );
    if (!copasst) {
      out['Participación del COPASST'] = metric(
        null,
        `Sin COPASST registrado para ${year}`,
        'No hay comité COPASST en el año consultado.',
      );
    } else if (copasst.legal_mode === 'vigia') {
      out['Participación del COPASST'] = metric(
        null,
        `Vigía de SST: sin reunión mensual obligatoria en ${monthText}`,
        'El Vigía de Seguridad y Salud en el Trabajo no tiene la periodicidad mensual del COPASST.',
      );
    } else if (copasst.compliance?.meeting_frequency !== 'monthly') {
      out['Participación del COPASST'] = metric(
        null,
        `La periodicidad registrada del comité no es mensual`,
        'La vista mensual solo aplica a comités con periodicidad mensual.',
      );
    } else {
      const periodStart = copasst.period_start?.slice(0, 7);
      const periodEnd = copasst.period_end?.slice(0, 7);
      if (
        (periodStart && monthKey < periodStart) ||
        (periodEnd && monthKey > periodEnd)
      ) {
        out['Participación del COPASST'] = metric(
          null,
          `El periodo del COPASST no cubre ${monthText}`,
          'El mes consultado está fuera del periodo del comité.',
        );
      } else {
        const heldMeetings = (copasst.meetings ?? []).filter(
          (meeting) =>
            meeting.status === 'held' &&
            meeting.meeting_date.slice(0, 7) === monthKey,
        ).length;
        out['Participación del COPASST'] = metric(
          ratio(heldMeetings, 1),
          `${heldMeetings} de 1 reunión del COPASST realizada en ${monthText}`,
          'La periodicidad mensual exige una reunión por mes; se cuentan las reuniones en estado held.',
        );
      }
    }

    // Registro estadístico 3.2.3: la fuente es la autoevaluación anual.
    const statisticalItem = (assessmentItems ?? []).find(
      (item) => item.code === '3.2.3',
    );
    const statisticalResult = statisticalItem
      ? statisticalItem.weight > 0
        ? ratio(statisticalItem.score, statisticalItem.weight)
        : statisticalItem.status === 'compliant'
          ? 100
          : null
      : null;
    out['Actualización del registro estadístico de AT, EL, incidentes y ausentismo'] =
      metric(
        statisticalResult,
        statisticalItem
          ? `Estándar 3.2.3 con ${
              statisticalItem.status === 'compliant'
                ? 'cumplimiento'
                : 'avance'
            } de ${
              statisticalResult == null ? '0' : statisticalResult.toFixed(2)
            } % (autoevaluación del año)`
          : 'Sin calificación del estándar 3.2.3',
        'La actualización del registro estadístico se califica en la autoevaluación anual; el resultado anual se muestra en el mes seleccionado.',
      );

    return out;
  }, [assessmentItems, committees, managementRecords, monthKey, year]);

  const queries = [
    accountabilityQuery,
    planQuery,
    coursesQuery,
    riskControlsQuery,
    eppDeliveriesQuery,
    emoExamsQuery,
    committeesQuery,
    emergencyQuery,
    hygieneConfigQuery,
    hygieneMeasurementsQuery,
    recordsQuery,
  ];

  return {
    metrics,
    resultMetrics,
    monthlyMetrics,
    isLoading:
      enabled &&
      queries.some((query) => Boolean(query.isLoading || query.isFetching)),
    isError: enabled && queries.some((query) => query.isError),
  };
}
