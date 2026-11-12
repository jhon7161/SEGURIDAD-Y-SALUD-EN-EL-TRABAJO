import { useMemo } from 'react';
import {
  useGetSstManagementRecordsQuery,
  useGetSstSelfAssessmentQuery,
  useGetSstYearHoursQuery,
  type SstMonthlyWorkHours,
} from '../../api/tenantApi';
import {
  eventsForYear,
  getAtelEvents,
  isPrevalentInYear,
  maxShiftWorkers,
  percentage,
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
  elCases: number;
}

export interface SstIndicatorData {
  year: number;
  isLoading: boolean;
  isError: boolean;
  workers: number;
  workerSource: IndicatorWorkerSource;
  workerSourceLabel: string;
  events: AtelEvent[];
  yearEvents: AtelEvent[];
  atEvents: AtelEvent[];
  fatalAtEvents: AtelEvent[];
  newElEvents: AtelEvent[];
  prevalentElEvents: AtelEvent[];
  lostDays: number;
  months: IndicatorMonthSummary[];
  yearHours: SstMonthlyWorkHours[] | undefined;
  accidentsByMonth: Record<string, number>;
  lostDaysByMonth: Record<string, number>;
  frequency: number;
  severity: number;
  mortality: number;
  prevalence: number;
  incidence: number;
}

export function useSstIndicatorData(year: number): SstIndicatorData {
  const recordsQuery = useGetSstManagementRecordsQuery({
    record_type: 'atel',
  });
  const yearHoursQuery = useGetSstYearHoursQuery({ year });
  const assessmentQuery = useGetSstSelfAssessmentQuery({ year });

  return useMemo(() => {
    const events = getAtelEvents(recordsQuery.data?.items ?? []);
    const yearEvents = eventsForYear(events, year);
    const atEvents = yearEvents.filter((event) => event.type === 'AT');
    const fatalAtEvents = atEvents.filter((event) => event.fatal);
    const newElEvents = yearEvents.filter((event) => event.type === 'EL');
    const prevalentElEvents = events.filter((event) =>
      isPrevalentInYear(event, year),
    );
    const hours = yearHoursQuery.data?.months ?? [];
    const assessmentWorkers =
      assessmentQuery.data?.assessment.worker_count ?? 0;
    const assessmentSettled = !assessmentQuery.isLoading;
    const shiftWorkers = maxShiftWorkers(hours);
    const workers =
      assessmentWorkers > 0
        ? assessmentWorkers
        : assessmentSettled
          ? shiftWorkers
          : 0;
    const workerSource: IndicatorWorkerSource =
      assessmentWorkers > 0
        ? 'self_assessment'
        : assessmentSettled && shiftWorkers > 0
          ? 'shifts'
          : 'none';
    const workerSourceLabel =
      assessmentWorkers > 0
        ? `Autoevaluación ${year} · número de trabajadores`
        : !assessmentSettled
          ? 'Cargando el número de trabajadores de la autoevaluación…'
          : shiftWorkers > 0
            ? 'Cuadro de turnos · máximo de trabajadores del año'
            : 'Sin dato de trabajadores: completa la autoevaluación o el cuadro de turnos';

    const monthMap = new Map<string, IndicatorMonthSummary>();
    for (const hour of hours) {
      monthMap.set(hour.month, {
        month: hour.month,
        workers: hour.workers,
        accidents: 0,
        lostDays: 0,
        elCases: 0,
      });
    }
    for (const event of atEvents) {
      const entry = monthMap.get(event.month) ?? {
        month: event.month,
        workers: 0,
        accidents: 0,
        lostDays: 0,
        elCases: 0,
      };
      entry.accidents += 1;
      entry.lostDays += event.lostDays;
      monthMap.set(event.month, entry);
    }
    for (const event of newElEvents) {
      const entry = monthMap.get(event.month) ?? {
        month: event.month,
        workers: 0,
        accidents: 0,
        lostDays: 0,
        elCases: 0,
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

    return {
      year,
      isLoading:
        recordsQuery.isLoading ||
        yearHoursQuery.isLoading ||
        assessmentQuery.isLoading,
      isError:
        recordsQuery.isError ||
        yearHoursQuery.isError ||
        assessmentQuery.isError,
      workers,
      workerSource,
      workerSourceLabel,
      events,
      yearEvents,
      atEvents,
      fatalAtEvents,
      newElEvents,
      prevalentElEvents,
      lostDays,
      months,
      yearHours: yearHoursQuery.data?.months,
      accidentsByMonth: allAccidentsByMonth,
      lostDaysByMonth,
      frequency: percentage(atEvents.length, workers),
      severity: percentage(lostDays, workers),
      mortality: percentage(fatalAtEvents.length, atEvents.length),
      prevalence: percentage(prevalentElEvents.length, workers),
      incidence: percentage(newElEvents.length, workers),
    };
  }, [
    assessmentQuery.data?.assessment.worker_count,
    assessmentQuery.isError,
    assessmentQuery.isLoading,
    recordsQuery.data?.items,
    recordsQuery.isError,
    recordsQuery.isLoading,
    year,
    yearHoursQuery.data?.months,
    yearHoursQuery.isError,
    yearHoursQuery.isLoading,
  ]);
}
