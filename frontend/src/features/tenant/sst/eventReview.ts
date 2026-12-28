import type { SstManagementRecord } from '../../api/tenantApi';
import { dateOf, matches } from './eventIndex';

const bogota = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' });
export function recordedDay(at?: string) {
  if (!at || !Number.isFinite(Date.parse(at))) return '';
  return at.length === 10 ? at : bogota.format(new Date(at));
}

// The event index already removes cancelled and duplicate records. Only use
// events directly linked to this assessment, never infer a control failure.
export function eventReview(
  records: SstManagementRecord[],
  year: number,
  at?: string,
) {
  const day = recordedDay(at);
  const current = records.filter((e) => dateOf(e).startsWith(year + '-'));
  if (!current.length) return null;
  const counts = { AT: 0, EL: 0, Incidente: 0, Mortal: 0 };
  let after = 0,
    same = 0,
    unknown = 0;
  for (const e of current) {
    if (!e.start_date || !day) unknown++;
    else if (e.start_date > day) after++;
    else if (e.start_date === day) same++;
    else continue;
    for (const type of Object.keys(counts) as (keyof typeof counts)[])
      if (matches(e, type)) counts[type]++;
  }
  return {
    day,
    after,
    same,
    unknown,
    counts,
    pending: after + same + unknown,
    total: current.length,
  };
}
export type EventReview = NonNullable<ReturnType<typeof eventReview>>;
