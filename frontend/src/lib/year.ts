const DAY_FORMATTER = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Bogota',
  year: 'numeric', month: '2-digit', day: '2-digit',
});

/** Día calendario que usa la API para egresos, vencimientos y seguimiento. */
export function colombiaDay(date = new Date()): string {
  return DAY_FORMATTER.format(date);
}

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
export function suggestedCycleYear(year: number, month: number): number {
  return month >= 11 ? year + 1 : year;
}

export const defaultCycleYear = suggestedCycleYear(currentYear, currentMonth);

/** Años disponibles en los selectores, incluyendo la vigencia siguiente. */
export const availableYears = Array.from(
  { length: currentYear + 1 - 2020 + 1 },
  (_, index) => currentYear + 1 - index,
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
