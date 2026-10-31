const holidayCache = new Map<number, Set<string>>();

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function nextMonday(date: Date): Date {
  const day = date.getUTCDay();
  const offset = day === 1 ? 0 : (8 - day) % 7;
  return addDays(date, offset);
}

function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 304);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

function buildHolidays(year: number): Set<string> {
  const holidays = new Set<string>();
  const add = (date: Date) => holidays.add(formatDate(date));

  // Festivos de fecha fija.
  add(new Date(Date.UTC(year, 0, 1))); // Año Nuevo
  add(new Date(Date.UTC(year, 4, 1))); // Día del Trabajo
  add(new Date(Date.UTC(year, 6, 20))); // Independencia
  add(new Date(Date.UTC(year, 7, 7))); // Batalla de Boyacá
  add(new Date(Date.UTC(year, 11, 8))); // Inmaculada Concepción
  add(new Date(Date.UTC(year, 11, 25))); // Navidad

  // Festivos trasladados al lunes siguiente (Ley Emiliani).
  add(nextMonday(new Date(Date.UTC(year, 0, 6)))); // Reyes Magos
  add(nextMonday(new Date(Date.UTC(year, 2, 19)))); // San José
  add(nextMonday(new Date(Date.UTC(year, 5, 29)))); // San Pedro y San Pablo
  add(nextMonday(new Date(Date.UTC(year, 7, 15)))); // Asunción
  add(nextMonday(new Date(Date.UTC(year, 9, 12)))); // Día de la Raza
  add(nextMonday(new Date(Date.UTC(year, 10, 1)))); // Todos los Santos
  add(nextMonday(new Date(Date.UTC(year, 10, 11)))); // Independencia de Cartagena

  // Festivos móviles derivados de la Pascua.
  const easter = easterSunday(year);
  add(addDays(easter, -3)); // Jueves Santo
  add(addDays(easter, -2)); // Viernes Santo
  add(addDays(easter, 43)); // Ascensión
  add(addDays(easter, 64)); // Corpus Christi
  add(addDays(easter, 71)); // Sagrado Corazón

  return holidays;
}

export function isColombianHoliday(date: string): boolean {
  const year = Number(date.slice(0, 4));
  if (!Number.isInteger(year) || year < 1900 || year > 2200) return false;
  let holidays = holidayCache.get(year);
  if (!holidays) {
    holidays = buildHolidays(year);
    holidayCache.set(year, holidays);
  }
  return holidays.has(date);
}

export function isColombianSunday(date: string): boolean {
  return new Date(`${date}T00:00:00Z`).getUTCDay() === 0;
}
