import { useMemo } from 'react';
import {
  useGetSstManagementRecordsQuery,
  useGetSstSelfAssessmentQuery,
  useGetSstYearHoursQuery,
  type SstMonthlyWorkHours,
} from '../../api/tenantApi';
import {
  absenceDays,
  eventsForYear,
  getAtelEvents,
  isPrevalentInYear,
  maxShiftWorkers,
  percentage,
  ratePer100k,
  sumChargedDays,
  sumLostDays,
  type AtelEvent,
} from './indicatorData';

export type IndicatorWorkerSource =
  | 'self_assessment'
  | 'shifts'
  | 'none';

export interface IndicatorMonthSummary {
  month: string;
  workers: number;
  accidents: number;
  lostDays: number;
  chargedDays: number;
  elCases: number;
  soatCases: number;
  licenseCases: number;
  calamityCases: number;
}

export interface SstIndicatorData {
  year: number;
  isLoading: boolean;
  isError: boolean;
  workers: number;
  /** Población adicional (independientes, cooperados, estudiantes, misión, contratistas). */
  externalWorkers: number;
  workerSource: IndicatorWorkerSource;
  workerSourceLabel: string;
  /** Promedio de trabajadores del periodo para enfermedad laboral. */
  averageWorkers: number;
  averageWorkersSourceLabel: string;
  events: AtelEvent[];
  yearEvents: AtelEvent[];
  atEvents: AtelEvent[];
  fatalAtEvents: AtelEvent[];
  newElEvents: AtelEvent[];
  prevalentElEvents: AtelEvent[];
  lostDays: number;
  chargedDays: number;
  /** Días de incapacidad por AT + días cargados (severidad del artículo 30). */
  severityDays: number;
  months: IndicatorMonthSummary[];
  yearHours: SstMonthlyWorkHours[] | undefined;
  scheduledDays: number;
  commonIncapacityDays: number;
  workIncapacityDays: number;
  /** Incapacidad laboral (ARL) + común (EPS) para ausentismo. */
  totalIncapacityDays: number;
  accidentsByMonth: Record<string, number>;
  lostDaysByMonth: Record<string, number>;
  frequency: number;
  severity: number;
  mortality: number;
  prevalence: number;
  incidence: number;
  absenteeism: number;
}

export function useSstIndicatorData(
  year: number,
  enabled = true,
): SstIndicatorData {
  const recordsQuery = useGetSstManagementRecordsQuery(
    { record_type: 'atel' },
    { skip: !enabled },
  );
  const yearHoursQuery = useGetSstYearHoursQuery({ year }, { skip: !enabled });
  const assessmentQuery = useGetSstSelfAssessmentQuery(
    { year },
    { skip: !enabled },
  );

  return useMemo(() => {
    const events = getAtelEvents(recordsQuery.data?.items ?? []);
    const yearEvents = eventsForYear(events, year);
    const atEvents = yearEvents.filter((event) => event.type === 'AT');
    const fatalAtEvents = atEvents.filter((event) => event.fatal);
    const newElEvents = yearEvents.filter((event) => event.type === 'EL');
    const prevalentElEvents = events.filter((event) =>
      isPrevalentInYear(event, year),
    );
    const hours = yearHoursQuery.currentData?.months ?? [];
    const assessment = assessmentQuery.currentData?.assessment;
    const assessmentBaseWorkers = assessment?.worker_count ?? 0;
    const externalWorkers =
      (assessment?.independent_worker_count ?? 0) +
      (assessment?.cooperative_worker_count ?? 0) +
      (assessment?.student_worker_count ?? 0) +
      (assessment?.mission_worker_count ?? 0) +
      (assessment?.contractor_worker_count ?? 0);
    const assessmentSettled = !assessmentQuery.isFetching;
    const shiftWorkers = maxShiftWorkers(hours);
    const baseWorkers =
      assessmentBaseWorkers > 0
        ? assessmentBaseWorkers
        : assessmentSettled
          ? shiftWorkers
          : 0;
    const workers = baseWorkers + externalWorkers;
    const workerSource: IndicatorWorkerSource =
      assessmentBaseWorkers > 0 || externalWorkers > 0
        ? 'self_assessment'
        : assessmentSettled && shiftWorkers > 0
          ? 'shifts'
          : 'none';
    const externalLabel =
      externalWorkers > 0 ? ` + ${externalWorkers} población adicional` : '';
    const workerSourceLabel =
      assessmentBaseWorkers > 0
        ? `Autoevaluación ${year} · ${assessmentBaseWorkers} empleados${externalLabel}`
        : !assessmentSettled
          ? 'Cargando el número de trabajadores de la autoevaluación…'
          : shiftWorkers > 0
            ? `Cuadro de turnos · máximo de trabajadores del año${externalLabel}`
            : externalWorkers > 0
              ? `Población adicional registrada en la autoevaluación (${externalWorkers})`
              : 'Sin dato de trabajadores: completa la autoevaluación o el cuadro de turnos';

    const monthlyWorkerValues = hours
      .map((hour) => hour.workers)
      .filter((value) => value > 0);
    const averageWorkers =
      monthlyWorkerValues.length > 0
        ? Math.round(
            (monthlyWorkerValues.reduce((total, value) => total + value, 0) /
              monthlyWorkerValues.length +
              externalWorkers) *
              100,
          ) / 100
        : workers;
    const averageWorkersSourceLabel =
      monthlyWorkerValues.length > 0
        ? `Promedio mensual del cuadro de turnos (${monthlyWorkerValues.length} mes(es))${externalLabel}`
        : workerSourceLabel;

    const monthMap = new Map<string, IndicatorMonthSummary>();
    for (const hour of hours) {
      monthMap.set(hour.month, {
        month: hour.month,
        workers: hour.workers + externalWorkers,
        accidents: 0,
        lostDays: 0,
        chargedDays: 0,
        elCases: 0,
        soatCases: hour.soat_cases,
        licenseCases: hour.license_cases,
        calamityCases: hour.calamity_cases,
      });
    }
    for (const event of atEvents) {
      const entry = monthMap.get(event.month) ?? {
        month: event.month,
        workers: 0,
        accidents: 0,
        lostDays: 0,
        chargedDays: 0,
        elCases: 0,
        soatCases: 0,
        licenseCases: 0,
        calamityCases: 0,
      };
      entry.accidents += 1;
      entry.lostDays += event.lostDays;
      entry.chargedDays += event.chargedDays;
      monthMap.set(event.month, entry);
    }
    for (const event of newElEvents) {
      const entry = monthMap.get(event.month) ?? {
        month: event.month,
        workers: 0,
        accidents: 0,
        lostDays: 0,
        chargedDays: 0,
        elCases: 0,
        soatCases: 0,
        licenseCases: 0,
        calamityCases: 0,
      };
      entry.elCases += 1;
      monthMap.set(event.month, entry);
    }
    const months = [...monthMap.values()].sort((a, b) =>
      a.month.localeCompare(b.month),
    );
    // El selector mensual de 3.3.1 puede consultar meses de otros años.
    // Se agrupan todos los AT por mes para no mezclar periodos.
    const allAccidentsByMonth: Record<string, number> = {};
    for (const event of events) {
      if (event.type !== 'AT') continue;
      allAccidentsByMonth[event.month] =
        (allAccidentsByMonth[event.month] ?? 0) + 1;
    }
    const lostDaysByMonth = Object.fromEntries(
      months.map((month) => [month.month, month.lostDays]),
    );
    const lostDays = sumLostDays(atEvents);
    const chargedDays = sumChargedDays(atEvents);
    const severityDays = lostDays + chargedDays;
    const scheduledDays = hours.reduce(
      (total, item) => total + item.scheduled_days,
      0,
    );
    const commonIncapacityDays = hours.reduce(
      (total, item) => total + item.common_incapacity_days,
      0,
    );
    const workIncapacityDays = hours.reduce(
      (total, item) => total + item.work_incapacity_days,
      0,
    );
    const totalIncapacityDays = hours.reduce((n, h) => n + absenceDays(h).counted, 0);

    return {
      year,
      isLoading:
        recordsQuery.isLoading ||
        yearHoursQuery.isFetching ||
        assessmentQuery.isFetching,
      isError:
        recordsQuery.isError ||
        yearHoursQuery.isError ||
        assessmentQuery.isError,
      workers,
      externalWorkers,
      workerSource,
      workerSourceLabel,
      averageWorkers,
      averageWorkersSourceLabel,
      events,
      yearEvents,
      atEvents,
      fatalAtEvents,
      newElEvents,
      prevalentElEvents,
      lostDays,
      chargedDays,
      severityDays,
      months,
      yearHours: yearHoursQuery.currentData?.months,
      scheduledDays,
      commonIncapacityDays,
      workIncapacityDays,
      totalIncapacityDays,
      accidentsByMonth: allAccidentsByMonth,
      lostDaysByMonth,
      frequency: percentage(atEvents.length, workers),
      severity: percentage(severityDays, workers),
      mortality: percentage(fatalAtEvents.length, atEvents.length),
      prevalence: ratePer100k(prevalentElEvents.length, averageWorkers),
      incidence: ratePer100k(newElEvents.length, averageWorkers),
      absenteeism: percentage(totalIncapacityDays, scheduledDays),
    };
  }, [
    assessmentQuery.currentData?.assessment?.worker_count,
    assessmentQuery.currentData?.assessment?.independent_worker_count,
    assessmentQuery.currentData?.assessment?.cooperative_worker_count,
    assessmentQuery.currentData?.assessment?.student_worker_count,
    assessmentQuery.currentData?.assessment?.mission_worker_count,
    assessmentQuery.currentData?.assessment?.contractor_worker_count,
    assessmentQuery.isError,
    assessmentQuery.isFetching,
    recordsQuery.data?.items,
    recordsQuery.isError,
    recordsQuery.isLoading,
    year,
    yearHoursQuery.currentData?.months,
    yearHoursQuery.isError,
    yearHoursQuery.isFetching,
  ]);
}
