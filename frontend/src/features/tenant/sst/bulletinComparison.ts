import { absenceDays, percentage } from './indicatorData';
import type { IndicatorMonthSnapshot } from './indicatorMonthly';
import type { SstIndicatorData } from './useSstIndicatorData';
export function compareMonth(
  data: SstIndicatorData,
  r: IndicatorMonthSnapshot,
  base: number,
  hours: SstIndicatorData['yearHours'],
) {
  const key = base + r.month.slice(4);
  const h = hours?.find((x) => x.month === key);
  const days = h ? absenceDays(h) : null;
  const before =
    h && days && h.scheduled_days > 0
      ? percentage(days.counted, h.scheduled_days)
      : null;
  const change =
    before != null && r.absenteeism != null
      ? Math.round((r.absenteeism - before) * 100) / 100
      : null;
  const events = data.events.filter((e) => e.month === key);
  const oldAt = events.filter((e) => e.type === 'AT').length;
  const oldEl = events.filter((e) => e.type === 'EL').length;
  const warnings: string[] = [];
  if (change != null && change > 0) warnings.push('Subió el ausentismo');
  if (r.atEvents > oldAt) warnings.push('Más accidentes registrados');
  if (r.newElEvents > oldEl) warnings.push('Más casos nuevos de EL');
  return {
    r,
    before,
    change,
    oldAt,
    oldEl,
    warnings,
    oldDays: days?.counted ?? 0,
    oldScheduled: h?.scheduled_days ?? 0,
  };
}
