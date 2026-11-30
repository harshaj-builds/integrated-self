import type { LocalDate } from './types.ts';

const DAY_MS = 86_400_000;

function toUtcMs(d: LocalDate): number {
  const [y, m, day] = d.split('-').map(Number);
  return Date.UTC(y!, m! - 1, day!);
}

/** Whole calendar days from a to b (b - a). */
export function daysBetween(a: LocalDate, b: LocalDate): number {
  return Math.round((toUtcMs(b) - toUtcMs(a)) / DAY_MS);
}

export function addDays(d: LocalDate, n: number): LocalDate {
  return new Date(toUtcMs(d) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Local date of an instant in an IANA timezone. */
export function localDateOf(instant: string | Date, timeZone: string): LocalDate {
  const date = typeof instant === 'string' ? new Date(instant) : instant;
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** "YYYY-MM" of a local date. */
export const monthOf = (d: LocalDate) => d.slice(0, 7);

export function previousMonth(d: LocalDate): string {
  const [y, m] = d.split('-').map(Number);
  return m === 1 ? `${y! - 1}-12` : `${y}-${String(m! - 1).padStart(2, '0')}`;
}
