import type { ISODate } from './types';

const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MONTHS = ['Jan', 'Feb', 'März', 'Apr', 'Mai', 'Juni', 'Juli', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(now: Date = new Date()): ISODate {
  return toISODate(now);
}

/** Parses YYYY-MM-DD as a UTC midnight timestamp (safe for day arithmetic, no DST issues). */
function utc(date: ISODate): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

export function addDays(date: ISODate, days: number): ISODate {
  const t = new Date(utc(date) + days * 86_400_000);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Whole days from `a` to `b` (b − a). */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((utc(b) - utc(a)) / 86_400_000);
}

/** Inclusive number of days in [from, to]. */
export function daysInclusive(from: ISODate, to: ISODate): number {
  return diffDays(from, to) + 1;
}

export function isValidISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return addDays(s, 0) === s;
}

function parts(date: ISODate) {
  const t = new Date(utc(date));
  return { wd: WEEKDAYS[t.getUTCDay()]!, day: t.getUTCDate(), month: MONTHS[t.getUTCMonth()]!, year: t.getUTCFullYear() };
}

/** "Sa 16. Jan", "Heute, Sa 16. Jan", "Gestern, Fr 15. Jan" */
export function formatDayHeader(date: ISODate, today: ISODate): string {
  const p = parts(date);
  const base = `${p.wd} ${p.day}. ${p.month}`;
  const delta = diffDays(date, today);
  if (delta === 0) return `Heute, ${base}`;
  if (delta === 1) return `Gestern, ${base}`;
  return base;
}

/** "16. Jan" or "16. Jan 2027" when the year differs from the reference year. */
export function formatShortDate(date: ISODate, refYear?: number): string {
  const p = parts(date);
  return refYear !== undefined && refYear !== p.year ? `${p.day}. ${p.month} ${p.year}` : `${p.day}. ${p.month}`;
}

/** "Heute", "Gestern" or "Sa 16. Jan" */
export function formatRelativeDay(date: ISODate, today: ISODate): string {
  const delta = diffDays(date, today);
  if (delta === 0) return 'Heute';
  if (delta === 1) return 'Gestern';
  if (delta === -1) return 'Morgen';
  const p = parts(date);
  return `${p.wd} ${p.day}. ${p.month}`;
}
