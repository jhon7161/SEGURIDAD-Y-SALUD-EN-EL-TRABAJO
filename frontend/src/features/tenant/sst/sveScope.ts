type Assignment = { site_id?: string | null; area_id?: string | null; position_id?: string | null };
type Dates = { start_date?: string | null; end_date?: string | null };

export function appliesToWorker(risk: Assignment & { status?: string; evaluation_date?: string },
  worker: Assignment, cutoff: string) {
  return (!risk.status || ['activo','revisado'].includes(risk.status)) &&
    (!risk.evaluation_date || risk.evaluation_date <= cutoff) &&
    (!risk.site_id || risk.site_id === worker.site_id) &&
    (!risk.area_id || risk.area_id === worker.area_id) &&
    (!risk.position_id || risk.position_id === worker.position_id);
}

export function currentMeasure(item: Dates & { status: string; is_permanent: boolean }, day: string) {
  return item.status === 'active' && (!item.start_date || item.start_date <= day) &&
    (item.is_permanent || !item.end_date || item.end_date >= day);
}

export function surveillanceYear(record: {
  year?: number;
  metadata?: Record<string, unknown> | null;
  start_date?: string | null;
  due_date?: string | null;
}) {
  for (const value of [record.year, record.metadata?.year, record.metadata?.sve_year]) {
    if (/^(20[2-9][0-9]|2100)$/.test(String(value))) return Number(value);
  }
  return Number((record.start_date || record.due_date)?.slice(0, 4));
}
