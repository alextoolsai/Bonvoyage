import { addDays, diffDays } from './dates';
import type { Expense, ISODate } from './types';

export interface DayPortion {
  date: ISODate;
  /** Share of the whole expense on this day (0..1); portions of one expense sum to 1. */
  fraction: number;
  /** 1-based day index within the period, or 0 for a plain expense. */
  index: number;
  /** Number of days of the period, or 1 for a plain expense. */
  of: number;
}

export function hasPeriod(e: Pick<Expense, 'period'>): boolean {
  return !!e.period && e.period.days > 1;
}

/**
 * Splits an expense over the days it counts for.
 * Plain expense: the whole amount on its date. Period: amount ÷ days on each day from period.start.
 * The stored amountMinor is always the total; in daily mode it was entered as rate × days.
 */
export function dayPortions(e: Pick<Expense, 'date' | 'period'>): DayPortion[] {
  if (!e.period || e.period.days <= 1) return [{ date: e.period?.start ?? e.date, fraction: 1, index: 0, of: 1 }];
  const n = e.period.days;
  return Array.from({ length: n }, (_, i) => ({ date: addDays(e.period!.start, i), fraction: 1 / n, index: i + 1, of: n }));
}

export function periodEnd(e: Pick<Expense, 'date' | 'period'>): ISODate {
  return e.period && e.period.days > 1 ? addDays(e.period.start, e.period.days - 1) : (e.period?.start ?? e.date);
}

/** Portion of `e` on `date`, or undefined if it does not count on that day. */
export function portionOn(e: Pick<Expense, 'date' | 'period'>, date: ISODate): DayPortion | undefined {
  if (!hasPeriod(e)) return (e.period?.start ?? e.date) === date ? dayPortions(e)[0] : undefined;
  const i = diffDays(e.period!.start, date);
  if (i < 0 || i >= e.period!.days) return undefined;
  return { date, fraction: 1 / e.period!.days, index: i + 1, of: e.period!.days };
}

/** Daily rate in minor units (unrounded) of a period expense. */
export function dailyMinor(e: Pick<Expense, 'amountMinor' | 'period'>): number {
  return e.period && e.period.days > 0 ? e.amountMinor / e.period.days : e.amountMinor;
}

/** Dates on which an expense appears in day lists: its booking date plus every period day. */
export function listDates(e: Pick<Expense, 'date' | 'period'>): ISODate[] {
  const dates = new Set<ISODate>([e.date]);
  if (hasPeriod(e)) for (const p of dayPortions(e)) dates.add(p.date);
  return [...dates];
}

/** Groups expenses by the dates they appear on (booking date and period days). */
export function groupByListDate<T extends Pick<Expense, 'date' | 'period'>>(expenses: T[]): Map<ISODate, T[]> {
  const map = new Map<ISODate, T[]>();
  for (const e of expenses) {
    for (const d of listDates(e)) {
      const list = map.get(d) ?? [];
      list.push(e);
      map.set(d, list);
    }
  }
  return map;
}

/** "Nacht" for accommodation, otherwise "Tag". */
export function unitLabel(isAccommodation: boolean, plural = false): string {
  if (isAccommodation) return plural ? 'Nächte' : 'Nacht';
  return plural ? 'Tage' : 'Tag';
}
