export const INDICATOR_ALL_YEAR_VALUE = 'todo';

export interface IndicatorMonthOption {
  value: string;
  number: number;
  label: string;
  shortLabel: string;
}

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export const INDICATOR_MONTH_OPTIONS: IndicatorMonthOption[] = MONTH_NAMES.map(
  (label, index) => ({
    value: String(index + 1).padStart(2, '0'),
    number: index + 1,
    label,
    shortLabel: label.slice(0, 3).toLowerCase(),
  }),
);

function padMonth(month: number): string {
  return String(month).padStart(2, '0');
}

/** Mes actual en formato MM (01 a 12). */
export function indicatorCurrentMonthValue(now = new Date()): string {
  return padMonth(now.getMonth() + 1);
}

/** Convierte un mes 01..12 al periodo YYYY-MM del año consultado. */
export function indicatorMonthKey(
  year: number,
  monthValue: string,
): string | null {
  const month = Number(monthValue);
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  return `${year}-${padMonth(month)}`;
}

export function normalizeIndicatorPeriod(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Indica si la periodicidad registrada en 6.1.1 corresponde a un indicador
 * mensual (acepta variantes como "Mensual" o "Mensual (corte 25)").
 */
export function isMonthlyIndicatorPeriod(period: string): boolean {
  return /^mensual\b/.test(normalizeIndicatorPeriod(period));
}

/**
 * Periodo mensual seleccionado: YYYY-MM o null cuando es "Todo el año".
 *
 * - `mes=todo` (o `all`) fuerza la vista de todo el año.
 * - `mes=01..12` (o `YYYY-MM`) elige ese mes del año consultado.
 * - Si no hay parámetro: año actual -> mes actual; años anteriores -> todo el
 *   año, salvo que el usuario elija un mes explícitamente.
 */
export type IndicatorMonthSelection = string | null;

export function resolveIndicatorMonth(
  searchParams: { get(name: string): string | null },
  year: number,
  now = new Date(),
): IndicatorMonthSelection {
  const raw = (searchParams.get('mes') ?? '').trim().toLowerCase();
  if (
    raw === INDICATOR_ALL_YEAR_VALUE ||
    raw === 'all' ||
    raw === 'todos'
  ) {
    return null;
  }
  if (raw) {
    const monthOnly = raw.match(/^(\d{1,2})$/);
    const monthFromKey = raw.match(/^\d{4}-(\d{2})$/);
    const month = monthOnly
      ? Number(monthOnly[1])
      : monthFromKey
        ? Number(monthFromKey[1])
        : NaN;
    if (Number.isInteger(month) && month >= 1 && month <= 12) {
      return `${year}-${padMonth(month)}`;
    }
  }
  return year === now.getFullYear()
    ? `${year}-${indicatorCurrentMonthValue(now)}`
    : null;
}

/** Normaliza el parámetro `mes` de la URL para conservarlo en enlaces. */
export function normalizeIndicatorMonthParam(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  const value = raw.trim().toLowerCase();
  if (
    value === INDICATOR_ALL_YEAR_VALUE ||
    value === 'all' ||
    value === 'todos'
  ) {
    return INDICATOR_ALL_YEAR_VALUE;
  }
  const match = value.match(/^(\d{1,2})$/);
  const fromKey = match ? null : value.match(/^\d{4}-(\d{2})$/);
  const rawMonth = match?.[1] ?? fromKey?.[1];
  if (!rawMonth) return null;
  const month = Number(rawMonth);
  return Number.isInteger(month) && month >= 1 && month <= 12
    ? padMonth(month)
    : null;
}

/** Valor del selector (01..12 o todo) a partir del periodo resuelto. */
export function indicatorMonthParamValue(
  month: IndicatorMonthSelection,
): string {
  return month ? month.slice(5, 7) : INDICATOR_ALL_YEAR_VALUE;
}

export function indicatorMonthLabel(monthKey: string): string {
  const monthNumber = Number(monthKey.slice(5, 7));
  const option = INDICATOR_MONTH_OPTIONS.find(
    (item) => item.number === monthNumber,
  );
  return `${option?.label ?? ''} de ${monthKey.slice(0, 4)}`.trim();
}

export function indicatorMonthShortLabel(monthKey: string): string {
  const monthNumber = Number(monthKey.slice(5, 7));
  const option = INDICATOR_MONTH_OPTIONS.find(
    (item) => item.number === monthNumber,
  );
  return `${option?.shortLabel ?? ''} ${monthKey.slice(0, 4)}`.trim();
}

export function indicatorPeriodLabel(
  year: number,
  month: IndicatorMonthSelection,
): string {
  return month ? indicatorMonthLabel(month) : `Todo el año ${year}`;
}
