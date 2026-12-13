import { portionPlaceShares } from './budget';
import { myEur } from './derive';
import { dayPortions } from './periods';
import type { Expense, Place, Trip } from './types';

export interface PlaceExpense {
  expense: Expense;
  /** My EUR that counts for this place (day portions × place share). */
  eur: number;
}

/** Expenses that count for a place with my EUR share there, largest first (incl. booked future nights). */
export function placeExpenses(place: Place, places: Place[], expenses: Expense[], trip: Pick<Trip, 'cardFeePct'>, meId: string): PlaceExpense[] {
  const out: PlaceExpense[] = [];
  for (const e of expenses) {
    if (e.isPrepaid) continue;
    const mine = myEur(e, trip, meId);
    let eur = 0;
    for (const p of dayPortions(e)) {
      const share = portionPlaceShares(e, p.date, places).find((s) => s.placeId === place.id);
      if (share) eur += mine * p.fraction * (share.pct / 100);
    }
    if (eur > 0) out.push({ expense: e, eur });
  }
  return out.sort((a, b) => b.eur - a.eur);
}

/** Sum per category of a list, largest first. */
export function topCategories(list: PlaceExpense[], limit = 3): { categoryId: string; eur: number }[] {
  const m = new Map<string, number>();
  for (const { expense, eur } of list) m.set(expense.categoryId, (m.get(expense.categoryId) ?? 0) + eur);
  return [...m].map(([categoryId, eur]) => ({ categoryId, eur })).sort((a, b) => b.eur - a.eur).slice(0, limit);
}

/** Expenses assigned to a route (bus ticket, ferry …), my EUR. */
export function routeExpenses(routeKey: string, expenses: Expense[], trip: Pick<Trip, 'cardFeePct'>, meId: string): PlaceExpense[] {
  return expenses
    .filter((e) => e.routeKey === routeKey)
    .map((expense) => ({ expense, eur: myEur(expense, trip, meId) }))
    .sort((a, b) => b.eur - a.eur);
}
