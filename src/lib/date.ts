const WARSAW_TIME_ZONE = 'Europe/Warsaw';
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** Klucz daty (YYYY-MM-DD) w strefie Europe/Warsaw, niezależnie od strefy urządzenia. */
export function dateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: WARSAW_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function isDateKey(value: unknown): value is string {
  return typeof value === 'string' && DATE_KEY.test(value);
}

/** Południe lokalne unika przesunięć daty przy zmianie czasu. */
export function parseDateKey(value: string): Date {
  return new Date(`${value}T12:00:00`);
}

export function weekdayOf(value: string): number {
  return parseDateKey(value).getDay();
}

/** Dodaje dni do klucza daty bez wpływu strefy czasowej i zmiany czasu. */
export function addDays(value: string, amount: number): string {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

/** Dodaje miesiące do klucza daty, przycinając dzień do końca miesiąca. */
export function addMonths(value: string, amount: number): string {
  const [year, month, day] = value.split('-').map(Number);
  const target = new Date(Date.UTC(year, month - 1 + amount, 1, 12));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0, 12)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
}
