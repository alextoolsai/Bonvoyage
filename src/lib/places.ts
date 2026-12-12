import type { ISODate, Place } from './types';

/**
 * The place whose period contains `date`. If periods overlap (travel day),
 * the place that starts latest wins – that is where you arrive and sleep.
 */
export function placeForDate(places: Place[], date: ISODate): Place | undefined {
  let best: Place | undefined;
  for (const p of places) {
    if (p.from <= date && date <= p.to) {
      if (!best || p.from > best.from) best = p;
    }
  }
  return best;
}

/** All places whose period contains `date`, ordered by start date ("Bangkok → Koh Chang"). */
export function placesOnDate(places: Place[], date: ISODate): Place[] {
  return places.filter((p) => p.from <= date && date <= p.to).sort((a, b) => a.from.localeCompare(b.from));
}

export const PLACE_COLORS = ['#0F766E', '#2563EB', '#C2410C', '#7C3AED', '#DB2777', '#CA8A04', '#059669', '#4B5563'];
