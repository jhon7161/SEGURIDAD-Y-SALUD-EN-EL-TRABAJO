const YEAR_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota',
  year: 'numeric',
});
const MONTH_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota',
  month: 'numeric',
});

/** Año vigente en Colombia (America/Bogota), sin depender de la zona del equipo. */
export const currentYear = Number(YEAR_FORMATTER.format(new Date()));

/** Mes vigente en Colombia (1-12). */
export const currentMonth = Number(MONTH_FORMATTER.format(new Date()));

/**
 * Vigencia sugerida por defecto: en noviembre y diciembre se prepara el año
 * siguiente; el resto del año se trabaja la vigencia en curso.
 */
export const defaultCycleYear =
  currentMonth >= 11 ? currentYear + 1 : currentYear;

/** Años disponibles en los selectores, incluyendo la vigencia siguiente. */
export const availableYears = Array.from(
  { length: Math.max(1, defaultCycleYear - 2018) },
  (_, index) => defaultCycleYear - index,
);

/** Lee la vigencia de la URL o usa la vigencia sugerida. */
export function readYear(search: string): number {
  const raw = new URLSearchParams(search).get('year');
  const value = Number(raw);
  if (raw && Number.isInteger(value) && value >= 2020 && value <= 2100) {
    return value;
  }
  return defaultCycleYear;
}
