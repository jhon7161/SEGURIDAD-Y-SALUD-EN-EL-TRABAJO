import { absenceDays, isPrevalentInYear, monthLabel, percentage, ratePer100k } from './indicatorData';
import type { SstIndicatorData } from './useSstIndicatorData';

export interface IndicatorMonthSnapshot {
  month: string;
  label: string;
  hasHours: boolean;
  hasEvents: boolean;
  hasData: boolean;
  workers: number;
  atEvents: number;
  fatalAtEvents: number;
  newElEvents: number;
  prevalentElEvents: number;
  lostDays: number;
  chargedDays: number;
  severityDays: number;
  scheduledDays: number;
  commonIncapacityDays: number;
  workIncapacityDays: number;
  totalIncapacityDays: number;
  soatCases: number;
  licenseCases: number;
  calamityCases: number;
  frequency: number | null;
  severity: number | null;
  mortality: number | null;
  prevalence: number | null;
  incidence: number | null;
  absenteeism: number | null;
}

/**
 * Instantánea mensual calculada con las mismas fuentes del tablero 3.3:
 * investigaciones AT/EL (eventos por fecha del evento), autoevaluación y
 * cuadro de turnos. Devuelve null en las métricas sin datos del mes para no
 * confundir "sin registro" con un resultado de 0 %.
 */
export function buildIndicatorMonthSnapshot(
  data: SstIndicatorData,
  monthKey: string,
): IndicatorMonthSnapshot {
  const [yearText, monthText] = monthKey.split('-');
  const yearNumber = Number(yearText);
  const monthNumber = Number(monthText);
  const summary = data.months.find((item) => item.month === monthKey);
  const hours = data.yearHours?.find((item) => item.month === monthKey);
  const atEvents = data.atEvents.filter((event) => event.month === monthKey);
  const fatalAtEvents = atEvents.filter((event) => event.fatal);
  const newElEvents = data.newElEvents.filter(
    (event) => event.month === monthKey,
  );
  const monthStart = `${monthKey}-01`;
  const monthEnd = new Date(Date.UTC(yearNumber, monthNumber, 0))
    .toISOString()
    .slice(0, 10);
  const prevalentElEvents = data.events.filter(
    (event) =>
      isPrevalentInYear(event, yearNumber) &&
      event.date <= monthEnd &&
      (!event.closedDate || event.closedDate >= monthStart),
  );
  const lostDays = atEvents.reduce((total, event) => total + event.lostDays, 0);
  const chargedDays = atEvents.reduce(
    (total, event) => total + event.chargedDays,
    0,
  );
  const severityDays = lostDays + chargedDays;
  const monthlyShiftWorkers = hours?.workers ?? 0;
  const workers =
    monthlyShiftWorkers > 0
      ? monthlyShiftWorkers + data.externalWorkers
      : data.workers;
  const scheduledDays = hours?.scheduled_days ?? 0;
  const commonIncapacityDays = hours?.common_incapacity_days ?? 0;
  const workIncapacityDays = hours?.work_incapacity_days ?? 0;
  const totalIncapacityDays = hours ? absenceDays(hours).counted : 0;
  const hasHours = Boolean(hours);
  const hasEvents = atEvents.length > 0 || newElEvents.length > 0;
  const hasAccidentData = hasHours || atEvents.length > 0;
  const hasData =
    hasHours || hasEvents || prevalentElEvents.length > 0;
  const workersForRatio = workers > 0 ? workers : null;

  return {
    month: monthKey,
    label: monthLabel(monthKey),
    hasHours,
    hasEvents,
    hasData,
    workers,
    atEvents: atEvents.length,
    fatalAtEvents: fatalAtEvents.length,
    newElEvents: newElEvents.length,
    prevalentElEvents: prevalentElEvents.length,
    lostDays,
    chargedDays,
    severityDays,
    scheduledDays,
    commonIncapacityDays,
    workIncapacityDays,
    totalIncapacityDays,
    soatCases: hours?.soat_cases ?? summary?.soatCases ?? 0,
    licenseCases: hours?.license_cases ?? summary?.licenseCases ?? 0,
    calamityCases: hours?.calamity_cases ?? summary?.calamityCases ?? 0,
    frequency:
      hasAccidentData && workersForRatio != null
        ? percentage(atEvents.length, workersForRatio)
        : null,
    severity:
      hasAccidentData && workersForRatio != null
        ? percentage(severityDays, workersForRatio)
        : null,
    mortality:
      atEvents.length > 0
        ? percentage(fatalAtEvents.length, atEvents.length)
        : null,
    prevalence:
      hasData && workersForRatio != null
        ? ratePer100k(prevalentElEvents.length, workersForRatio)
        : null,
    incidence:
      hasData && workersForRatio != null
        ? ratePer100k(newElEvents.length, workersForRatio)
        : null,
    absenteeism:
      hasHours && scheduledDays > 0
        ? percentage(totalIncapacityDays, scheduledDays)
        : null,
  };
}
