import type { ISODate, Leg, Place, TransportMode } from './types';

export const TRANSPORT_MODES: { mode: TransportMode; label: string }[] = [
  { mode: 'flight', label: 'Flug' },
  { mode: 'train', label: 'Bahn' },
  { mode: 'bus', label: 'Bus' },
  { mode: 'car', label: 'Auto/Taxi' },
  { mode: 'ferry', label: 'Fähre/Boot' },
  { mode: 'scooter', label: 'Roller' },
];

export function modeLabel(mode: TransportMode): string {
  return TRANSPORT_MODES.find((m) => m.mode === mode)?.label ?? mode;
}

export interface Route {
  /** Stable key for URLs: "<fromId>><toId>" */
  key: string;
  from: Place;
  to: Place;
  /** Saved details, if any. */
  leg?: Leg;
  /** Travel day: saved date or the destination's first day. */
  date: ISODate;
}

export function routeKey(fromId: string, toId: string): string {
  return `${fromId}>${toId}`;
}

/**
 * Routes between consecutive places (sorted by start date, then end date).
 * Saved legs are attached when they match the pair; legs of pairs that are no longer
 * consecutive are ignored (kept in the DB in case the order changes back).
 */
export function routesBetween(places: Place[], legs: Leg[]): Route[] {
  const sorted = [...places].sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
  const routes: Route[] = [];
  for (let i = 0; i + 1 < sorted.length; i++) {
    const from = sorted[i]!;
    const to = sorted[i + 1]!;
    const leg = legs.find((l) => l.fromPlaceId === from.id && l.toPlaceId === to.id);
    routes.push({ key: routeKey(from.id, to.id), from, to, leg, date: leg?.date ?? to.from });
  }
  return routes;
}

/** Ordered list for the UI: place, route, place, route, place … */
export type PlaceOrRoute = { kind: 'place'; place: Place } | { kind: 'route'; route: Route };

export function interleave(places: Place[], legs: Leg[]): PlaceOrRoute[] {
  const sorted = [...places].sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
  const routes = routesBetween(sorted, legs);
  const out: PlaceOrRoute[] = [];
  sorted.forEach((place, i) => {
    out.push({ kind: 'place', place });
    const r = routes[i];
    if (r) out.push({ kind: 'route', route: r });
  });
  return out;
}

/** Routes whose travel day is `date` (for day headers). */
export function routesOnDate(routes: Route[], date: ISODate): Route[] {
  return routes.filter((r) => r.date === date);
}
