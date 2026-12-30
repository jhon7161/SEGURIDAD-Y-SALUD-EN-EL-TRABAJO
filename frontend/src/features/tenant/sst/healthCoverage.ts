export function healthCutoff(year: number, now = new Date()) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(now);
  return today < year + '-12-31' ? today : year + '-12-31';
}

interface Exposure {
  start_date: string;
  end_date?: string | null;
  measurements: { date: string; next_date?: string | null }[];
}

export function currentExposure(worker: Exposure, year: number, cutoff: string) {
  return cutoff >= year + '-01-01' && !!worker.start_date && worker.start_date <= cutoff &&
    (!worker.end_date || worker.end_date >= cutoff);
}

export function hasCurrentMeasurement(worker: Exposure, cutoff: string) {
  return worker.measurements.some(measurement =>
    measurement.date >= worker.start_date && measurement.date <= cutoff &&
    (!measurement.next_date || measurement.next_date >= cutoff),
  );
}

interface ExposureKey {
  employee_id: string;
  critical_activity_code: string;
}

export function pendingExposures<T extends ExposureKey & { arl_class: string | null }>(
  candidates: T[],
  workers: ExposureKey[],
) {
  const key = (item: ExposureKey) => item.employee_id + '|' + item.critical_activity_code;
  const registered = new Set(workers.map(key));
  return candidates.filter(candidate =>
    (candidate.arl_class === 'IV' || candidate.arl_class === 'V') && !registered.has(key(candidate)),
  );
}
