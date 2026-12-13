import { addDays, daysInclusive, diffDays } from './dates';
import { expenseEur, myEur } from './derive';
import { dayPortions, hasPeriod } from './periods';
import { placeForDate } from './places';
import type { Expense, ISODate, Place, PlaceShare, Trip } from './types';

export type Scope = 'me' | 'group';
export type Warning = 'none' | 'yellow' | 'red';

type TripLike = Pick<Trip, 'startDate' | 'endDate' | 'budgetMode' | 'budgetAmount' | 'cardFeePct'>;

/** EUR cents of an expense for the chosen scope (my share or whole group). */
export function scopedEur(e: Expense, trip: Pick<Trip, 'cardFeePct'>, meId: string, scope: Scope): number {
  return scope === 'me' ? myEur(e, trip, meId) : expenseEur(e, trip);
}

/** Total budget in EUR cents, or 0 if none is set. */
export function budgetTotal(trip: TripLike): number {
  if (!trip.budgetAmount || trip.budgetAmount <= 0) return 0;
  return trip.budgetMode === 'daily' ? trip.budgetAmount * daysInclusive(trip.startDate, trip.endDate) : trip.budgetAmount;
}

export interface BudgetStatus {
  budget: number;
  tripDays: number;
  /** Days of the trip up to and including today (0 before the trip). */
  pastDays: number;
  /** Trip days after today. */
  restDays: number;
  /** Trip days from today on (incl. today). */
  restDaysInclToday: number;
  prepaid: number;
  /** Day portions up to and including today, without prepaid. */
  soFar: number;
  soFarUntilYesterday: number;
  spentToday: number;
  /** Day portions after today (already booked periods). */
  fixedFuture: number;
  /** soFar without period items ÷ past days; undefined before the trip. */
  variablePerDay?: number;
  /** Average per day on site so far (soFar ÷ past days). */
  avgPerDay?: number;
  forecast?: number;
  forecastProvisional: boolean;
  /** Daily target for today and what is left of it; undefined without budget or after the trip. */
  dailyTarget?: number;
  availableToday?: number;
  warning: Warning;
  /** How much less per day keeps the trip within budget (only when the forecast is over budget). */
  savePerDay?: number;
}

/** Budget, forecast and warnings exactly as defined in CLAUDE.md › Budget und Prognose. */
export function budgetStatus(trip: TripLike, expenses: Expense[], meId: string, today: ISODate, scope: Scope = 'me'): BudgetStatus {
  const tripDays = daysInclusive(trip.startDate, trip.endDate);
  const before = today < trip.startDate;
  const pastDays = before ? 0 : Math.min(diffDays(trip.startDate, today) + 1, tripDays);
  const restDays = before ? tripDays : Math.max(0, diffDays(today, trip.endDate));
  const restDaysInclToday = before ? tripDays : Math.max(0, diffDays(today, trip.endDate) + 1);

  let prepaid = 0, soFar = 0, soFarUntilYesterday = 0, spentToday = 0, fixedFuture = 0, soFarVariable = 0;
  for (const e of expenses) {
    const eur = scopedEur(e, trip, meId, scope);
    if (e.isPrepaid) {
      prepaid += eur;
      continue;
    }
    const isPeriod = hasPeriod(e);
    for (const p of dayPortions(e)) {
      const v = eur * p.fraction;
      if (p.date > today) fixedFuture += v;
      else {
        soFar += v;
        if (!isPeriod) soFarVariable += v;
        if (p.date === today) spentToday += v;
        else soFarUntilYesterday += v;
      }
    }
  }

  const budget = budgetTotal(trip);
  const variablePerDay = pastDays > 0 ? soFarVariable / pastDays : undefined;
  const avgPerDay = pastDays > 0 ? soFar / pastDays : undefined;
  const forecast = variablePerDay !== undefined ? prepaid + soFar + fixedFuture + variablePerDay * restDays : undefined;

  let dailyTarget: number | undefined;
  let availableToday: number | undefined;
  if (budget > 0 && restDaysInclToday > 0) {
    dailyTarget = (budget - prepaid - soFarUntilYesterday - fixedFuture) / restDaysInclToday;
    availableToday = dailyTarget - spentToday;
  }

  let warning: Warning = 'none';
  let savePerDay: number | undefined;
  if (budget > 0 && forecast !== undefined) {
    if (forecast >= budget) warning = 'red';
    else if (forecast >= budget * 0.9) warning = 'yellow';
    if (forecast > budget && restDaysInclToday > 0) savePerDay = (forecast - budget) / restDaysInclToday;
  }

  return {
    budget, tripDays, pastDays, restDays, restDaysInclToday, prepaid, soFar, soFarUntilYesterday, spentToday, fixedFuture,
    variablePerDay, avgPerDay, forecast, forecastProvisional: pastDays <= 2, dailyTarget, availableToday, warning, savePerDay,
  };
}

/** Place shares of one day portion: explicit shares win, otherwise the place of that day. */
export function portionPlaceShares(e: Pick<Expense, 'placeShares'>, date: ISODate, places: Place[]): PlaceShare[] {
  const explicit = (e.placeShares ?? []).filter((s) => places.some((p) => p.id === s.placeId));
  if (explicit.length > 0) return explicit;
  const p = placeForDate(places, date);
  return p ? [{ placeId: p.id, pct: 100 }] : [];
}

export interface PlaceStats {
  /** EUR cents on site at this place up to and including today (no prepaid). */
  spent: number;
  /** Days spent at this place so far (each date counted for the place it belongs to). */
  days: number;
  perDay?: number;
  isCurrent: boolean;
  isFuture: boolean;
}

export function placeStats(place: Place, places: Place[], expenses: Expense[], trip: Pick<Trip, 'cardFeePct'>, meId: string, today: ISODate, scope: Scope = 'me'): PlaceStats {
  let spent = 0;
  for (const e of expenses) {
    if (e.isPrepaid) continue;
    const eur = scopedEur(e, trip, meId, scope);
    for (const p of dayPortions(e)) {
      if (p.date > today) continue;
      const share = portionPlaceShares(e, p.date, places).find((s) => s.placeId === place.id);
      if (share) spent += eur * p.fraction * (share.pct / 100);
    }
  }
  let days = 0;
  const last = place.to < today ? place.to : today;
  for (let i = 0; i <= diffDays(place.from, last); i++) {
    if (placeForDate(places, addDays(place.from, i))?.id === place.id) days++;
  }
  return {
    spent,
    days,
    perDay: days > 0 ? spent / days : undefined,
    isCurrent: placeForDate(places, today)?.id === place.id,
    isFuture: place.from > today,
  };
}


export interface SubBudget {
  kind: 'place' | 'category';
  id: string;
  budget: number;
  /** Already committed EUR cents (my share): booked day portions incl. future days, for categories also prepaid. */
  spent: number;
}

/**
 * Optional budgets per place (Place.budget) and per category (Trip.categoryBudgets), always "my share".
 * Places count on-site day portions with their place shares; categories count everything incl. prepaid.
 */
export function subBudgets(trip: Pick<Trip, 'cardFeePct' | 'categoryBudgets'>, places: Place[], expenses: Expense[], meId: string): SubBudget[] {
  const rows: SubBudget[] = [];
  for (const place of places) {
    if (!place.budget || place.budget <= 0) continue;
    let spent = 0;
    for (const e of expenses) {
      if (e.isPrepaid) continue;
      const eur = scopedEur(e, trip, meId, 'me');
      for (const p of dayPortions(e)) {
        const share = portionPlaceShares(e, p.date, places).find((s) => s.placeId === place.id);
        if (share) spent += eur * p.fraction * (share.pct / 100);
      }
    }
    rows.push({ kind: 'place', id: place.id, budget: place.budget, spent });
  }
  for (const [categoryId, budget] of Object.entries(trip.categoryBudgets ?? {})) {
    if (!budget || budget <= 0) continue;
    const spent = expenses.filter((e) => e.categoryId === categoryId).reduce((a, e) => a + scopedEur(e, trip, meId, 'me'), 0);
    rows.push({ kind: 'category', id: categoryId, budget, spent });
  }
  return rows;
}
