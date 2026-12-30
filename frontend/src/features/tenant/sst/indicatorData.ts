import type { SstManagementRecord, SstStandardEvidence } from '../../api/tenantApi';

export type AtelEventType = 'AT' | 'EL' | 'Incidente';

export interface AtelEvent {
  id: string;
  title: string;
  date: string;
  year: number;
  month: string;
  type: AtelEventType;
  worker: string;
  diagnosis: string;
  severity: string;
  lostDays: number;
  /** Días cargados por muerte, invalidez o incapacidad permanente parcial. */
  chargedDays: number;
  fatal: boolean;
  caseStatus: string;
  closedDate: string | null;
  status: string;
}

/** Indicadores de enfermedad laboral expresados por cada 100.000 trabajadores. */
export function usesRatePer100k(code: string | null | undefined): boolean {
  return code === '3.3.4' || code === '3.3.5';
}

function metadataText(
  record: SstManagementRecord,
  key: string,
): string {
  const value = record.metadata?.[key];
  return typeof value === 'string' ? value.trim() : '';
}

function metadataNumber(
  record: SstManagementRecord,
  key: string,
): number {
  const value = record.metadata?.[key];
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

/**
 * Identifica únicamente los registros que representan un evento AT, EL o un
 * incidente. Los registros de gestión (por ejemplo, el análisis estadístico
 * 3.2.3) se excluyen para que no inflen los indicadores.
 */
export function eventType(
  record: SstManagementRecord,
): AtelEventType | null {
  const typed = metadataText(record, 'event_type');
  if (typed === 'AT' || typed === 'EL' || typed === 'Incidente') {
    return typed;
  }
  const title = record.title.trim().toLowerCase();
  if (/^(inc|incidente)\b/.test(title)) return 'Incidente';
  if (/^(el|enfermedad)\b/.test(title)) return 'EL';
  if (/^(at|accidente)\b/.test(title)) return 'AT';
  if (/furat/.test(title)) return 'AT';
  if (/furel/.test(title)) return 'EL';
  if (/enfermedad laboral/.test(title)) return 'EL';
  if (/accidente de trabajo/.test(title)) return 'AT';
  return null;
}

export function toAtelEvent(record: SstManagementRecord): AtelEvent | null {
  const type = eventType(record);
  if (!type) return null;
  const date = record.start_date ?? record.created_at.slice(0, 10);
  if (!date) return null;
  const year = Number(date.slice(0, 4));
  if (!Number.isFinite(year)) return null;
  const severity = metadataText(record, 'severity');
  const closedDate = metadataText(record, 'closed_date') || null;
  return {
    id: record.id,
    title: record.title,
    date,
    year,
    month: date.slice(0, 7),
    type,
    worker:
      record.employee_name ?? record.user_name ?? 'Trabajador sin asignar',
    diagnosis: metadataText(record, 'diagnosis'),
    severity,
    lostDays: metadataNumber(record, 'lost_days'),
    chargedDays: metadataNumber(record, 'charged_days'),
    fatal: /mortal|fallec|muert/.test(severity.toLowerCase()),
    caseStatus: metadataText(record, 'case_status').toLowerCase(),
    closedDate,
    status: record.status,
  };
}

export function getAtelEvents(records: SstManagementRecord[]): AtelEvent[] {
  return Array.from(new Map(records.map(record => [record.id, record])).values())
    .filter((record) => record.status !== 'cancelled')
    .map(toAtelEvent)
    .filter((event): event is AtelEvent => event !== null)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function eventsForYear(
  events: AtelEvent[],
  year: number,
): AtelEvent[] {
  return events.filter((event) => event.year === year);
}

/**
 * Un caso de enfermedad laboral es prevalente en el año cuando ya existía
 * (fue diagnosticado en ese año o antes) y no se cerró antes del periodo
 * consultado.
 */
export function isPrevalentInYear(event: AtelEvent, year: number): boolean {
  if (event.type !== 'EL' || event.year > year) return false;
  if (event.closedDate) {
    const closedYear = Number(event.closedDate.slice(0, 4));
    if (Number.isFinite(closedYear) && closedYear < year) return false;
  }
  if (
    !event.closedDate && event.year < year &&
    ['closed', 'cerrado', 'resuelto', 'curado', 'archivado'].includes(
      event.caseStatus,
    )
  ) {
    return false;
  }
  return true;
}
export function sumLostDays(events: AtelEvent[]): number {
  return events.reduce((total, event) => total + event.lostDays, 0);
}

export function sumChargedDays(events: AtelEvent[]): number {
  return events.reduce((total, event) => total + event.chargedDays, 0);
}

export function percentage(
  numerator: number,
  denominator: number,
): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 10000) / 100;
}

/** Tasa por cada 100.000 trabajadores (artículo 30, enfermedad laboral). */
export function ratePer100k(
  numerator: number,
  denominator: number,
): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 100000 * 100) / 100;
}

export function formatIndicator(value: number): string {
  return `${value.toFixed(2)} %`;
}

export function formatRatePer100k(value: number): string {
  return `${value.toLocaleString('es-CO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} por cada 100.000`;
}

/** Formatea según la unidad oficial del indicador. */
export function formatIndicatorByCode(
  code: string | null | undefined,
  value: number,
): string {
  return usesRatePer100k(code)
    ? formatRatePer100k(value)
    : formatIndicator(value);
}

export function maxShiftWorkers(
  months: Array<{ workers: number }> | undefined,
): number {
  const values = (months ?? [])
    .map((month) => month.workers)
    .filter((value) => value > 0);
  return values.length > 0 ? Math.max(...values) : 0;
}

export function monthLabel(month: string): string {
  const [year, value] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('es-CO', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, (value ?? 1) - 1, 1));
}

export function eventConditionLabel(event: AtelEvent): string {
  if (event.type === 'Incidente') return 'Incidente (no suma)';
  if (event.type === 'AT') {
    return event.fatal ? 'AT mortal' : `AT ${event.severity || 'sin clasificar'}`;
  }
  if (
    ['existing', 'existente', 'prevalente', 'activo'].includes(
      event.caseStatus,
    )
  ) {
    return 'EL · caso existente';
  }
  if (
    ['closed', 'cerrado', 'resuelto', 'curado', 'archivado'].includes(
      event.caseStatus,
    )
  ) {
    return 'EL · caso cerrado';
  }
  return 'EL · caso nuevo';
}

const EVENT_STATUS_LABELS: Record<string, string> = {
  planned: 'Programado',
  in_progress: 'En ejecución',
  completed: 'Completado',
  verified: 'Verificado',
  cancelled: 'Cancelado',
};

export function eventStatusLabel(status: string): string {
  return EVENT_STATUS_LABELS[status] ?? status;
}


// Both origins can occur on separate shifts for the same worker and date.
export function absenceDays(row: {
  common_incapacity_days: number;
  work_incapacity_days: number;
  classified_days?: number;
  incapacity_days?: number;
}) {
  const sum = row.common_incapacity_days + row.work_incapacity_days;
  const counted = row.classified_days ?? sum;
  return {
    counted,
    overlap: row.classified_days == null ? null : sum - counted,
    unknown: row.incapacity_days == null ? null : row.incapacity_days - counted,
  };
}


// La fecha de firma o carga describe el soporte. Solo el registro de gestión
// permite contabilizar un evento y determinar su fecha de ocurrencia.
export function classifyAtelEvidence(
  events: AtelEvent[],
  evidence: SstStandardEvidence[],
) {
  const types = new Map(events.map(({ id, type }) => [id, type]));
  return Array.from(new Map(evidence.map((item) => [item.id, item])).values())
    .flatMap((item) => {
      const label = [item.title, item.notes, item.file_name].join(' ').toLowerCase();
      const type = label.includes('furat') ? 'AT' : label.includes('furel') ? 'EL' : null;
      if (!type) return [];
      const date = item.signed_date || item.created_at;
      return [{
        year: Number(date.slice(0, 4)),
        month: Number(date.slice(5, 7)),
        linked: types.get(item.source_id?.trim() ?? '') === type,
      }];
    });
}

export function evidenceEventType(
  item: SstStandardEvidence,
): AtelEventType | null {
  const text =
    `${item.title} ${item.notes ?? ''} ${item.file_name ?? ''}`.toLowerCase();
  if (text.includes('furat')) return 'AT';
  if (text.includes('furel')) return 'EL';
  return null;
}

/**
 * Un soporte FURAT/FUREL solo acredita un evento si su source_id coincide con
 * una investigacion AT/EL vigente del mismo tipo. Los demas quedan pendientes
 * de conciliacion y nunca crean eventos por si solos.
 */
export function splitAtelEvidence(
  records: SstManagementRecord[],
  evidence: SstStandardEvidence[],
): { linked: SstStandardEvidence[]; pending: SstStandardEvidence[] } {
  const eventTypes = new Map(
    getAtelEvents(records).map((event) => [event.id, event.type]),
  );
  const linked: SstStandardEvidence[] = [];
  const pending: SstStandardEvidence[] = [];
  for (const item of Array.from(
    new Map(evidence.map((entry) => [entry.id, entry])).values(),
  )) {
    const type = evidenceEventType(item);
    if (!type) continue;
    const sourceId = item.source_id?.trim();
    if (sourceId && eventTypes.get(sourceId) === type) linked.push(item);
    else pending.push(item);
  }
  return { linked, pending };
}
