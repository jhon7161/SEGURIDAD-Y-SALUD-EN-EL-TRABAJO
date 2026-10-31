export const FACTOR_LABELS: Record<string, string> = {
  illumination: 'Iluminación',
  noise: 'Ruido',
  temperature: 'Confort térmico',
  thermal_stress: 'Estrés térmico (WBGT)',
  vibration: 'Vibración',
  chemical: 'Sustancias peligrosas',
  ergonomic: 'Ergonomía y movimientos repetitivos',
  biological: 'Riesgo biológico',
  psychosocial: 'Riesgo psicosocial',
  non_ionizing: 'Radiaciones no ionizantes',
  radiation: 'Radiaciones ionizantes',
};

export const FACTOR_UNITS: Record<string, string> = {
  illumination: 'lux',
  noise: 'dB(A)',
  temperature: '°C',
  thermal_stress: '°C WBGT',
  vibration: 'm/s²',
  chemical: 'mg/m³',
  ergonomic: 'puntos',
  biological: 'UFC/m³',
  psychosocial: 'puntos',
  non_ionizing: 'mW/cm²',
  radiation: 'mSv',
};

export const RESULT_LABELS: Record<string, string> = {
  compliant: 'Cumple',
  warning: 'Advertencia',
  exceeded: 'Fuera de límite',
};

export const RESULT_CLASSES: Record<string, string> = {
  compliant: 'badge--active',
  warning: 'emo--restricciones',
  exceeded: 'emo--no-apto',
};

export const SEVERITY_LABELS: Record<string, string> = {
  warning: 'Preventiva',
  critical: 'Crítica',
};

export const ALERT_STATUS_LABELS: Record<string, string> = {
  open: 'Abierta',
  acknowledged: 'Atendida',
  closed: 'Cerrada',
};

export const MONTHS = [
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

export function formatNumber(
  value: number | string | null | undefined,
  unit?: string,
): string {
  if (value === null || value === undefined || value === '') return '—';
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(numeric)) return '—';
  const formatted = Number.isInteger(numeric)
    ? String(numeric)
    : numeric.toFixed(2);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  return value.slice(0, 10);
}
