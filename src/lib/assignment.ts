import { placeForDate } from './places';
import type { Expense, Place, PlaceShare } from './types';

/** How an expense is tied to places: by its date, to one place, to a route, or custom shares (later). */
export type Assignment =
  | { kind: 'auto' }
  | { kind: 'place'; placeId: string }
  | { kind: 'route'; key: string; fromId: string; toId: string }
  | { kind: 'custom'; shares: PlaceShare[] };

export function parseRouteKey(key: string): { fromId: string; toId: string } | undefined {
  const [fromId, toId] = key.split('>');
  return fromId && toId ? { fromId, toId } : undefined;
}

export function assignmentOf(expense: Pick<Expense, 'placeShares' | 'routeKey'>): Assignment {
  if (expense.routeKey) {
    const r = parseRouteKey(expense.routeKey);
    if (r) return { kind: 'route', key: expense.routeKey, ...r };
  }
  const shares = expense.placeShares ?? [];
  if (shares.length === 0) return { kind: 'auto' };
  if (shares.length === 1 && shares[0]!.pct === 100) return { kind: 'place', placeId: shares[0]!.placeId };
  return { kind: 'custom', shares };
}

/** Fields to store on the expense for an assignment. A route counts 50/50 to both places. */
export function assignmentFields(a: Assignment): { placeShares?: PlaceShare[]; routeKey?: string } {
  switch (a.kind) {
    case 'auto':
      return {};
    case 'place':
      return { placeShares: [{ placeId: a.placeId, pct: 100 }] };
    case 'route':
      return { placeShares: [{ placeId: a.fromId, pct: 50 }, { placeId: a.toId, pct: 50 }], routeKey: a.key };
    case 'custom':
      return { placeShares: a.shares };
  }
}

/**
 * Which places an expense counts towards, with percentages.
 * Explicit shares win; otherwise the place whose period contains the date (100 %).
 * Shares pointing to deleted places are dropped.
 */
export function placeSharesOf(expense: Pick<Expense, 'date' | 'placeShares'>, places: Place[]): PlaceShare[] {
  const explicit = (expense.placeShares ?? []).filter((s) => places.some((p) => p.id === s.placeId));
  if (explicit.length > 0) return explicit;
  const auto = placeForDate(places, expense.date);
  return auto ? [{ placeId: auto.id, pct: 100 }] : [];
}

/** Fraction (0..1) of the expense that counts towards `placeId`. */
export function placeFraction(expense: Pick<Expense, 'date' | 'placeShares'>, places: Place[], placeId: string): number {
  return (placeSharesOf(expense, places).find((s) => s.placeId === placeId)?.pct ?? 0) / 100;
}
