import type {
  ComplianceArea,
  ComplianceCounts,
  ComplianceEffectiveStatus,
  ComplianceInstance,
  ComplianceSelfAssessment,
  ComplianceSummaryResponse,
  ComplianceClosure,
} from '../api/tenantApi';

export const AREA_LABELS: Record<ComplianceArea, string> = {
  sst: 'Seguridad y salud en el trabajo',
  th: 'Talento humano',
  nm: 'Nómina',
  jr: 'Jurídica',
  convivencia: 'Convivencia laboral',
  pesv: 'PESV · Seguridad vial',
  general: 'General',
};

export const AREA_SHORT_LABELS: Record<ComplianceArea, string> = {
  sst: 'SST',
  th: 'Talento humano',
  nm: 'Nómina',
  jr: 'Jurídica',
  convivencia: 'Convivencia',
  pesv: 'PESV',
  general: 'General',
};

export const AREA_ORDER: ComplianceArea[] = [
  'sst',
  'th',
  'nm',
  'jr',
  'convivencia',
  'pesv',
  'general',
];

export const STATUS_LABELS: Record<ComplianceEffectiveStatus, string> = {
  pending: 'Pendiente',
  in_progress: 'En progreso',
  done: 'Cumplida',
  not_applicable: 'No aplica',
  overdue: 'Vencida',
  due_soon: 'Por vencer (15 días)',
};

export const STATUS_CLASSES: Record<
  ComplianceEffectiveStatus,
  string
> = {
  pending: 'badge badge--comp-pending',
  in_progress: 'badge badge--comp-progress',
  done: 'badge badge--comp-done',
  not_applicable: 'badge badge--comp-na',
  overdue: 'badge badge--comp-overdue',
  due_soon: 'badge badge--comp-soon',
};

export const STORED_STATUS_OPTIONS: Array<{
  value: ComplianceInstance['status'];
  label: string;
}> = [
  { value: 'pending', label: 'Pendiente' },
  { value: 'in_progress', label: 'En progreso' },
  { value: 'done', label: 'Cumplida' },
  { value: 'not_applicable', label: 'No aplica' },
];

export const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export const MONTH_SHORT_NAMES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

export const RATING_LABELS: Record<string, string> = {
  critico: 'Crítico',
  moderadamente_aceptable: 'Moderadamente aceptable',
  aceptable: 'Aceptable',
};

/** El ejemplo de planeación anual usa la vigencia siguiente en diciembre. */
export function defaultAnnualYear(now = new Date()): number {
  const current = now.getFullYear();
  return now.getMonth() === 11 ? current + 1 : current;
}

export function currentCalendarYear(now = new Date()): number {
  return now.getFullYear();
}

export function availableYears(selected: number): number[] {
  const now = new Date();
  const values = new Set<number>([
    selected,
    now.getFullYear(),
    now.getFullYear() + 1,
    now.getFullYear() - 1,
    2026,
    2027,
  ]);
  return [...values].filter((year) => year >= 2020 && year <= 2100).sort(
    (a, b) => b - a,
  );
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

export function formatPct(value: number | null | undefined): string {
  return formatPercent(value);
}

export function daysLabel(instance: ComplianceInstance): string {
  if (instance.status === 'done') return 'Cumplida';
  if (instance.status === 'not_applicable') return 'No aplica';
  if (instance.days_remaining < 0) {
    const days = Math.abs(instance.days_remaining);
    return `Vencida hace ${days} ${days === 1 ? 'día' : 'días'}`;
  }
  if (instance.days_remaining === 0) return 'Vence hoy';
  return `Faltan ${instance.days_remaining} ${instance.days_remaining === 1 ? 'día' : 'días'}`;
}

export function ratingLabel(rating: string | null | undefined): string {
  if (!rating) return 'Sin calificar';
  return RATING_LABELS[rating] ?? rating;
}

export function assessmentSummary(
  assessment: ComplianceSelfAssessment | null | undefined,
): string {
  if (!assessment) return 'Sin autoevaluación';
  return `${formatPercent(assessment.compliance_pct)} · ${ratingLabel(assessment.rating)}`;
}

export function closureSummary(
  closure: ComplianceClosure | null | undefined,
): string {
  if (!closure) return 'Vigencia abierta';
  if (closure.status === 'closed') return 'Vigencia cerrada';
  return 'Cierre en borrador';
}

export function pct(part: number, total: number): number {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

export function emptyCounts(): ComplianceCounts {
  return {
    total: 0,
    overdue: 0,
    due_soon: 0,
    done: 0,
    not_applicable: 0,
    open: 0,
    completion_pct: 0,
  };
}

function escapeCsv(value: unknown): string {
  const text =
    value === null || value === undefined ? '' : String(value);
  if (/[";\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime: string,
): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadComplianceCsv(
  filename: string,
  items: ComplianceInstance[],
): void {
  const header = [
    'Año',
    'Área',
    'Categoría',
    'Obligación',
    'Norma',
    'Vence',
    'Vencimiento original',
    'Estado',
    'Estado efectivo',
    'Responsable',
    'Evidencias',
    'Justificación',
    'Notas',
  ];
  const rows = items.map((item) => [
    item.year,
    AREA_SHORT_LABELS[item.area] ?? item.area,
    item.category ?? '',
    item.title,
    item.legal_norm ?? '',
    item.due_date,
    item.original_due_date,
    STATUS_LABELS[item.status] ?? item.status,
    STATUS_LABELS[item.effective_status] ?? item.effective_status,
    item.responsible_name ?? 'Sin asignar',
    item.evidence_count,
    item.justification ?? '',
    item.notes ?? '',
  ]);
  const csv = [
    header.map(escapeCsv).join(';'),
    ...rows.map((row) => row.map(escapeCsv).join(';')),
  ].join('\r\n');
  downloadTextFile(filename, `\uFEFF${csv}`, 'text/csv');
}

function icsEscape(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function icsDate(dateOnly: string): string {
  return dateOnly.replace(/-/g, '');
}

function nextDate(dateOnly: string): string {
  const [year, month, day] = dateOnly.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + 1));
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
  ].join('');
}

export function downloadComplianceIcs(
  filename: string,
  items: ComplianceInstance[],
): void {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VAMOSTIO//Cumplimiento anual//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Cumplimiento anual VAMOSTIO',
  ];
  for (const item of items) {
    const description = [
      `Área: ${AREA_SHORT_LABELS[item.area] ?? item.area}`,
      `Estado: ${STATUS_LABELS[item.effective_status] ?? item.effective_status}`,
      item.legal_norm ? `Norma: ${item.legal_norm}` : '',
      item.responsible_name ? `Responsable: ${item.responsible_name}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${item.id}@vamostio`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(item.due_date)}`,
      `DTEND;VALUE=DATE:${nextDate(item.due_date)}`,
      `SUMMARY:${icsEscape(`[${AREA_SHORT_LABELS[item.area] ?? item.area}] ${item.title}`)}`,
      `DESCRIPTION:${icsEscape(description)}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  downloadTextFile(filename, `${lines.join('\r\n')}\r\n`, 'text/calendar');
}

function htmlEscape(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadClosurePackage(
  year: number,
  summary: ComplianceSummaryResponse | undefined,
  items: ComplianceInstance[],
  closure?: ComplianceClosure | null,
): void {
  const counts = summary?.counts ?? emptyCounts();
  const rows = items
    .map(
      (item) => `<tr>
        <td>${htmlEscape(AREA_SHORT_LABELS[item.area] ?? item.area)}</td>
        <td>${htmlEscape(item.title)}</td>
        <td>${htmlEscape(item.legal_norm ?? '')}</td>
        <td>${htmlEscape(item.due_date)}</td>
        <td>${htmlEscape(STATUS_LABELS[item.effective_status] ?? item.effective_status)}</td>
        <td>${htmlEscape(item.responsible_name ?? 'Sin asignar')}</td>
        <td>${htmlEscape(item.evidence_count)}</td>
        <td>${htmlEscape(item.justification ?? '')}</td>
      </tr>`,
    )
    .join('');
  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>Paquete de cierre de cumplimiento ${year}</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; color: #111827; padding: 32px; line-height: 1.45; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 16px; margin: 24px 0 8px; }
  .meta { color: #4b5563; font-size: 13px; }
  .cards { display: flex; flex-wrap: wrap; gap: 12px; margin: 16px 0; }
  .card { border: 1px solid #d1d5db; border-radius: 8px; padding: 12px 16px; min-width: 130px; }
  .card strong { display: block; font-size: 22px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f3f4f6; }
</style>
</head>
<body>
  <h1>Paquete de cierre de cumplimiento anual ${year}</h1>
  <p class="meta">Generado por VAMOSTIO el ${htmlEscape(new Date().toLocaleString('es-CO'))}.
  ${closure?.status === 'closed' ? `Vigencia cerrada el ${htmlEscape(closure.closed_at ?? '')}.` : 'Vigencia aún abierta.'}</p>
  <div class="cards">
    <div class="card"><span>Total obligaciones</span><strong>${counts.total}</strong></div>
    <div class="card"><span>Cumplidas</span><strong>${counts.done}</strong></div>
    <div class="card"><span>Vencidas</span><strong>${counts.overdue}</strong></div>
    <div class="card"><span>No aplica</span><strong>${counts.not_applicable}</strong></div>
    <div class="card"><span>% cumplimiento</span><strong>${formatPercent(counts.completion_pct)}</strong></div>
  </div>
  <h2>Autoevaluación de estándares mínimos</h2>
  <p>${htmlEscape(
    summary?.selfAssessment
      ? `${formatPercent(summary.selfAssessment.compliance_pct)} · ${ratingLabel(summary.selfAssessment.rating)}`
      : 'Sin autoevaluación registrada para la vigencia.',
  )}</p>
  <h2>Radicación</h2>
  <p>${htmlEscape(
    closure?.radicated_at
      ? `Radicado el ${closure.radicated_at}${closure.radication_number ? ` con número ${closure.radication_number}` : ''}.`
      : 'Sin radicación registrada.',
  )}</p>
  <p>${htmlEscape(closure?.notes ?? '')}</p>
  <h2>Detalle de obligaciones</h2>
  <table>
    <thead><tr><th>Área</th><th>Obligación</th><th>Norma</th><th>Vence</th><th>Estado</th><th>Responsable</th><th>Evidencias</th><th>Justificación</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="8">Sin obligaciones materializadas.</td></tr>'}</tbody>
  </table>
</body>
</html>`;
  downloadTextFile(
    `paquete-cierre-cumplimiento-${year}.html`,
    html,
    'text/html',
  );
}
