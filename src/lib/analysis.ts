import { budgetTotal, portionPlaceShares, scopedEur, type Scope } from './budget';
import { addDays, daysInclusive } from './dates';
import { dayPortions } from './periods';
import { placeForDate } from './places';
import type { Expense, ISODate, PaymentMethod, Place, Trip } from './types';

export type PeriodFilter = { kind: 'all' } | { kind: 'last7' } | { kind: 'place'; placeId: string };

export interface AnalysisFilter {
  period: PeriodFilter;
  payment: 'all' | PaymentMethod;
  /** 'all' or the id of the person who paid. */
  payer: string;
  scope: Scope;
  /** Include prepaid costs (flight, insurance …); only with the whole-trip period. */
  prepaid: boolean;
}

export const DEFAULT_FILTER: AnalysisFilter = { period: { kind: 'all' }, payment: 'all', payer: 'all', scope: 'me', prepaid: true };

type TripLike = Pick<Trip, 'startDate' | 'endDate' | 'cardFeePct' | 'budgetMode' | 'budgetAmount'>;

export interface CategorySlice {
  categoryId: string | 'rest';
  eur: number;
}

export interface DayBar {
  date: ISODate;
  eur: number;
  isToday: boolean;
}

export interface Analysis {
  /** Undefined before the trip has started (then only prepaid costs can be shown). */
  from?: ISODate;
  to?: ISODate;
  days: number;
  /** On site + prepaid (if included). */
  total: number;
  /** Prepaid part of `total` (incl. receipts dated before the trip). */
  prepaid: number;
  /** Already booked days after today (e.g. hotel nights), part of `total`. */
  booked: number;
  /** On site only, per day of the range. */
  avgPerDay?: number;
  /** Largest categories first; at most `maxSlices`, the rest summed up as 'rest'. */
  slices: CategorySlice[];
  byCategory: Map<string, number>;
  bars: DayBar[];
  /** Planned EUR per day: (budget − prepaid) ÷ trip days; undefined without budget. */
  targetPerDay?: number;
  maxDay?: DayBar;
  /** Share (0..1) paid in cash. */
  cashShare?: number;
  biggest?: { expense: Expense; eur: number };
  /** EUR of card surcharges in the filtered amount. */
  cardFees: number;
}

/** Date range of the analysis: trip start (or filter start) up to today, never past the trip end. */
export function analysisRange(trip: Pick<Trip, 'startDate' | 'endDate'>, places: Place[], period: PeriodFilter, today: ISODate): { from: ISODate; to: ISODate } | undefined {
  let from = trip.startDate;
  let to = today < trip.endDate ? today : trip.endDate;
  if (period.kind === 'last7') from = addDays(to, -6) > from ? addDays(to, -6) : from;
  if (period.kind === 'place') {
    const p = places.find((x) => x.id === period.placeId);
    if (!p) return undefined;
    from = p.from;
    to = p.to < to ? p.to : to;
  }
  return to >= from ? { from, to } : undefined;
}

/**
 * Spending on site (without prepaid) by category and day, for the analysis page.
 * Period items count with their day portions; with a place filter only that place's share counts.
 */
export function analyze(
  trip: TripLike,
  places: Place[],
  expenses: Expense[],
  meId: string,
  today: ISODate,
  filter: AnalysisFilter,
  maxSlices = 6,
): Analysis | undefined {
  const range = analysisRange(trip, places, filter.period, today);
  const withPrepaid = filter.prepaid && filter.period.kind === 'all';
  if (!range && !withPrepaid) return undefined;
  const from = range?.from;
  const to = range?.to;
  const rangeDays = range ? daysInclusive(range.from, range.to) : 0;
  // For a place, only days that belong to it count (the transition day belongs to the later place).
  const days = !range ? 0 : filter.period.kind === 'place'
    ? Math.max(1, Array.from({ length: rangeDays }, (_, i) => addDays(range.from, i)).filter((d) => placeForDate(places, d)?.id === (filter.period as { placeId: string }).placeId).length)
    : rangeDays;
  const perDay = new Map<ISODate, number>();
  const byCategory = new Map<string, number>();
  let total = 0, cash = 0, cardFees = 0, prepaid = 0, booked = 0;
  let biggest: Analysis['biggest'];

  let prepaidAll = 0;
  for (const e of expenses) if (e.isPrepaid) prepaidAll += scopedEur(e, trip, meId, filter.scope);

  for (const e of expenses) {
    if (e.isPrepaid && !withPrepaid) continue;
    if (filter.payment !== 'all' && e.paymentMethod !== filter.payment) continue;
    if (filter.payer !== 'all' && e.payerId !== filter.payer) continue;
    const eur = scopedEur(e, trip, meId, filter.scope);
    const feeFactor = e.paymentMethod === 'card' && trip.cardFeePct > 0 ? trip.cardFeePct / (100 + trip.cardFeePct) : 0;
    let counted = 0;
    // Prepaid costs count in full, but not per day.
    if (e.isPrepaid) {
      counted = eur;
      prepaid += eur;
    } else for (const p of dayPortions(e)) {
      if (withPrepaid && (p.date < trip.startDate || (to === undefined || p.date > to))) {
        // Before the trip: counts like prepaid. After today: already booked. Neither goes into the day bars.
        const v = eur * p.fraction;
        if (p.date < trip.startDate) prepaid += v;
        else booked += v;
        counted += v;
        continue;
      }
      if (!from || !to || p.date < from || p.date > to) continue;
      let weight = p.fraction;
      if (filter.period.kind === 'place') {
        const pid = filter.period.placeId;
        weight *= (portionPlaceShares(e, p.date, places).find((s) => s.placeId === pid)?.pct ?? 0) / 100;
      }
      if (weight === 0) continue;
      const v = eur * weight;
      counted += v;
      perDay.set(p.date, (perDay.get(p.date) ?? 0) + v);
    }
    if (counted === 0) continue;
    total += counted;
    byCategory.set(e.categoryId, (byCategory.get(e.categoryId) ?? 0) + counted);
    if (e.paymentMethod === 'cash') cash += counted;
    cardFees += counted * feeFactor;
    if (!biggest || counted > biggest.eur) biggest = { expense: e, eur: counted };
  }

  const sorted = [...byCategory].sort((a, b) => b[1] - a[1]);
  const slices: CategorySlice[] = sorted.slice(0, maxSlices).map(([categoryId, eur]) => ({ categoryId, eur }));
  const rest = sorted.slice(maxSlices).reduce((a, [, v]) => a + v, 0);
  if (rest > 0) slices.push({ categoryId: 'rest', eur: rest });

  const bars: DayBar[] = Array.from({ length: rangeDays }, (_, i) => {
    const date = addDays(from!, i);
    return { date, eur: perDay.get(date) ?? 0, isToday: date === today };
  });
  const budget = budgetTotal(trip);
  const tripDays = daysInclusive(trip.startDate, trip.endDate);
  const maxDay = bars.reduce<DayBar | undefined>((m, b) => (b.eur > (m?.eur ?? 0) ? b : m), undefined);

  return {
    from, to, days, total, prepaid, booked, avgPerDay: days > 0 ? (total - prepaid - booked) / days : undefined, slices, byCategory, bars,
    targetPerDay: budget > 0 ? (budget - prepaidAll) / tripDays : undefined,
    maxDay, cashShare: total > 0 ? cash / total : undefined, biggest, cardFees,
  };
}

export interface PlaceComparison {
  cheaper: Place;
  pricier: Place;
  /** How much cheaper per day, 0..1. */
  pct: number;
  /** Category with the largest per-day difference, and its change from pricier → cheaper. */
  category?: { categoryId: string; pct: number };
}

/** Per-day spending of each place (only days already spent there), and a comparison sentence. */
export function comparePlaces(
  trip: TripLike, places: Place[], expenses: Expense[], meId: string, today: ISODate, filter: AnalysisFilter,
): { rows: { place: Place; perDay: number }[]; comparison?: PlaceComparison } {
  const stats = places
    .map((place) => {
      const a = analyze(trip, places, expenses, meId, today, { ...filter, period: { kind: 'place', placeId: place.id } });
      if (!a) return undefined;
      return { place, perDay: a.avgPerDay ?? 0, byCat: new Map([...a.byCategory].map(([k, v]) => [k, v / a.days])) };
    })
    .filter((x): x is NonNullable<typeof x> => !!x && x.perDay > 0);
  const rows = stats.map(({ place, perDay }) => ({ place, perDay }));
  if (stats.length < 2) return { rows };
  const sorted = [...stats].sort((a, b) => b.perDay - a.perDay);
  const pricier = sorted[0]!;
  const cheaper = sorted[sorted.length - 1]!;
  let category: PlaceComparison['category'];
  let bestDiff = 0;
  for (const [cat, v] of pricier.byCat) {
    const w = cheaper.byCat.get(cat) ?? 0;
    if (v - w > bestDiff && v > 0) {
      bestDiff = v - w;
      category = { categoryId: cat, pct: (w - v) / v };
    }
  }
  return { rows, comparison: { cheaper: cheaper.place, pricier: pricier.place, pct: 1 - cheaper.perDay / pricier.perDay, category } };
}
