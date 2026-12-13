import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { SETTING_ACTIVE_TRIP } from '../db/repo';
import { routesBetween, type Route } from '../lib/legs';
import type { Category, Expense, Leg, Person, Place, Settlement, Trip } from '../lib/types';

export interface TripData {
  trip: Trip;
  places: Place[];
  legs: Leg[];
  routes: Route[];
  persons: Person[];
  participants: Person[];
  me: Person;
  categories: Category[];
  categoryById: Map<string, Category>;
  expenses: Expense[]; // not deleted
  /** Settlements of this trip, without those tied to a deleted expense. */
  settlements: Settlement[];
}

/** undefined = loading, null = no active trip */
export function useTripData(): TripData | null | undefined {
  return useLiveQuery(async () => {
    const setting = await db.settings.get(SETTING_ACTIVE_TRIP);
    let trip = typeof setting?.value === 'string' ? await db.trips.get(setting.value) : undefined;
    if (!trip) trip = (await db.trips.toArray()).filter((t) => !t.archived).sort((a, b) => b.createdAt - a.createdAt)[0];
    if (!trip) return null;
    const [places, legs, persons, categories, expenses, settlements] = await Promise.all([
      db.places.where('tripId').equals(trip.id).toArray(),
      db.legs.where('tripId').equals(trip.id).toArray(),
      db.persons.toArray(),
      db.categories.orderBy('order').toArray(),
      db.expenses.where('tripId').equals(trip.id).filter((e) => !e.deletedAt).toArray(),
      db.settlements.where('tripId').equals(trip.id).toArray(),
    ]);
    const me = persons.find((p) => p.isMe);
    if (!me) return null;
    places.sort((a, b) => a.from.localeCompare(b.from));
    const participants = trip.participantIds
      .map((id) => persons.find((p) => p.id === id))
      .filter((p): p is Person => !!p);
    return {
      trip,
      places,
      legs,
      routes: routesBetween(places, legs),
      persons,
      participants,
      me,
      categories: categories.filter((c) => !c.hiddenInTripIds.includes(trip.id)),
      categoryById: new Map(categories.map((c) => [c.id, c])),
      expenses,
      settlements: settlements.filter((s) => !s.expenseId || expenses.some((e) => e.id === s.expenseId)),
    };
  });
}
