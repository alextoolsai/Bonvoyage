import { db } from './db';
import { todayISO } from '../lib/dates';
import { fetchEcbRate, isRateFinal, rateQueryDate } from '../lib/rates';
import { normalizeTerm, OTHER_CATEGORY_ID, suggestCategory } from '../lib/categories';
import type { Category, Expense, ISODate, Leg, Person, Place, Settlement, Trip, BudgetMode } from '../lib/types';
import { settlementForItem, type OpenItem } from '../lib/balances';

// ---------- settings ----------

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key);
  return row === undefined ? fallback : (row.value as T);
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value });
}

export const SETTING_ACTIVE_TRIP = 'activeTripId';
export const SETTING_ANIMATION = 'saveAnimation';
export const SETTING_HOME = 'homePlace';

// ---------- persons ----------

export async function getMe(): Promise<Person> {
  const me = await db.persons.filter((p) => p.isMe).first();
  if (me) return me;
  const created: Person = { id: crypto.randomUUID(), name: 'Ich', isMe: true };
  await db.persons.add(created);
  return created;
}

// ---------- trips ----------

export interface NewTripInput {
  name: string;
  startDate: ISODate;
  endDate: ISODate;
  currency: string;
  companionName?: string;
  cardFeePct: number;
  budgetMode?: BudgetMode;
  /** EUR cents, total or per day. */
  budgetAmount?: number;
}

export async function createTrip(input: NewTripInput): Promise<Trip> {
  const me = await getMe();
  const participantIds = [me.id];
  return db.transaction('rw', db.trips, db.persons, db.settings, async () => {
    if (input.companionName?.trim()) {
      const name = input.companionName.trim();
      let companion = await db.persons.filter((p) => !p.isMe && p.name === name).first();
      if (!companion) {
        companion = { id: crypto.randomUUID(), name, isMe: false };
        await db.persons.add(companion);
      }
      participantIds.push(companion.id);
    }
    const now = Date.now();
    const trip: Trip = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      startDate: input.startDate,
      endDate: input.endDate,
      homeCurrency: 'EUR',
      currencies: [input.currency],
      budgetMode: input.budgetMode ?? 'total',
      budgetAmount: input.budgetAmount ?? 0,
      cardFeePct: input.cardFeePct,
      participantIds,
      defaultSplit: 'me',
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    await db.trips.add(trip);
    await setSetting(SETTING_ACTIVE_TRIP, trip.id);
    return trip;
  });
}

export async function updateTrip(id: string, changes: Partial<Trip>): Promise<void> {
  await db.trips.update(id, { ...changes, updatedAt: Date.now() });
}

/**
 * Permanently deletes a trip with its places, expenses (incl. trash) and settlements.
 * People stay in the address book. If it was the active trip, the newest remaining trip becomes active.
 */
export async function deleteTrip(id: string): Promise<void> {
  await db.transaction('rw', [db.trips, db.places, db.legs, db.expenses, db.settlements, db.settings], async () => {
    await db.expenses.where('tripId').equals(id).delete();
    await db.legs.where('tripId').equals(id).delete();
    await db.places.where('tripId').equals(id).delete();
    await db.settlements.where('tripId').equals(id).delete();
    await db.trips.delete(id);
    const active = await db.settings.get(SETTING_ACTIVE_TRIP);
    if (active?.value === id) {
      const next = (await db.trips.toArray()).filter((t) => !t.archived).sort((a, b) => b.createdAt - a.createdAt)[0];
      if (next) await setSetting(SETTING_ACTIVE_TRIP, next.id);
      else await db.settings.delete(SETTING_ACTIVE_TRIP);
    }
  });
}

export async function savePlace(place: Place): Promise<void> {
  await db.places.put(place);
}

export async function deletePlace(id: string): Promise<void> {
  await db.transaction('rw', db.places, db.legs, db.expenses, async () => {
    await db.places.delete(id);
    await db.legs.filter((l) => l.fromPlaceId === id || l.toPlaceId === id).delete();
    // Remove the place from explicit place shares; automatic assignment follows the dates anyway.
    await db.expenses
      .filter((e) => (e.placeShares?.some((s) => s.placeId === id) ?? false) || (e.routeKey?.split('>').includes(id) ?? false))
      .modify((e) => {
        // A route through a deleted place no longer exists: fall back to automatic assignment.
        if (e.routeKey?.split('>').includes(id)) {
          delete e.routeKey;
          delete e.placeShares;
          return;
        }
        e.placeShares = e.placeShares!.filter((s) => s.placeId !== id);
        if (e.placeShares.length === 0) delete e.placeShares;
      });
  });
}

export async function saveLeg(leg: Leg): Promise<void> {
  await db.legs.put(leg);
}

// ---------- expenses ----------

export async function saveExpense(expense: Expense): Promise<void> {
  await db.expenses.put({ ...expense, updatedAt: Date.now() });
}

export async function softDeleteExpense(id: string): Promise<void> {
  await db.expenses.update(id, { deletedAt: Date.now(), updatedAt: Date.now() });
}

export async function restoreExpense(id: string): Promise<void> {
  await db.expenses.where('id').equals(id).modify((e) => {
    delete e.deletedAt;
    e.updatedAt = Date.now();
  });
}

export async function purgeExpense(id: string): Promise<void> {
  await db.expenses.delete(id);
}

const TRASH_DAYS = 30;

/** Permanently removes expenses that have been in the trash for more than 30 days. */
export async function purgeOldTrash(now = Date.now()): Promise<number> {
  const limit = now - TRASH_DAYS * 86_400_000;
  return db.expenses.where('deletedAt').below(limit).delete();
}

export async function learnRule(description: string, categoryId: string): Promise<void> {
  const term = normalizeTerm(description);
  if (term) await db.learnedRules.put({ term, categoryId });
}

// ---------- exchange rates ----------

export interface RateLookup {
  rate: number;
  rateDate: ISODate;
  provisional: boolean;
  source: 'cache' | 'ecb' | 'fallback';
}

/**
 * Rate for `currency` on `date`: cache → ECB → last known rate (provisional).
 * Returns undefined only if nothing is known at all (first use without network).
 */
export async function lookupRate(currency: string, date: ISODate): Promise<RateLookup | undefined> {
  if (currency === 'EUR') return { rate: 1, rateDate: date, provisional: false, source: 'cache' };
  const today = todayISO();
  const asked = rateQueryDate(date, today);

  const cached = await db.rateCache.get([currency, asked]);
  if (cached) return { rate: cached.rate, rateDate: cached.rateDate, provisional: false, source: 'cache' };

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetchEcbRate(currency, asked, ctrl.signal).finally(() => clearTimeout(timer));
    // Only cache rates that can no longer change; today's ECB rate may still be published later.
    if (isRateFinal(asked, res.rateDate, today)) await db.rateCache.put({ currency, date: asked, rateDate: res.rateDate, rate: res.rate });
    // Remember the newest rate per currency as a fallback for offline use.
    await rememberLatest(currency, res.rate, res.rateDate);
    // An online ECB rate counts as final; "provisional" is reserved for the offline fallback.
    return { rate: res.rate, rateDate: res.rateDate, provisional: false, source: 'ecb' };
  } catch {
    const fallback = await nearestKnownRate(currency, asked);
    return fallback ? { ...fallback, provisional: true, source: 'fallback' } : undefined;
  }
}

async function rememberLatest(currency: string, rate: number, rateDate: ISODate): Promise<void> {
  const key = `latestRate:${currency}`;
  const prev = await getSetting<{ rate: number; rateDate: ISODate } | null>(key, null);
  if (!prev || prev.rateDate <= rateDate) await setSetting(key, { rate, rateDate });
}

/** Best guess without network: the newest known rate on or before `date`, else the newest known at all. */
async function nearestKnownRate(currency: string, date: ISODate): Promise<{ rate: number; rateDate: ISODate } | undefined> {
  const cached = await db.rateCache
    .where('[currency+date]')
    .between([currency, '0000-00-00'], [currency, date], true, true)
    .toArray();
  const latest = await getSetting<{ rate: number; rateDate: ISODate } | null>(`latestRate:${currency}`, null);
  const candidates = cached.map((c) => ({ rate: c.rate, rateDate: c.rateDate }));
  if (latest) candidates.push(latest);
  const onOrBefore = candidates.filter((c) => c.rateDate <= date).sort((a, b) => b.rateDate.localeCompare(a.rateDate));
  return onOrBefore[0] ?? latest ?? undefined;
}

/**
 * Tries to replace provisional rates with final ECB rates (when back online).
 * Manual rates are never touched. Returns the number of updated expenses.
 */
export async function refreshProvisionalRates(): Promise<number> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;
  const open = await db.expenses.filter((e) => e.rateIsProvisional && !e.rateIsManual && !e.deletedAt).toArray();
  let updated = 0;
  for (const e of open) {
    const r = await lookupRate(e.currency, e.date);
    if (r && r.source !== 'fallback') {
      await db.expenses.update(e.id, { rate: r.rate, rateIsProvisional: r.provisional, updatedAt: Date.now() });
      if (!r.provisional) updated++;
    }
  }
  return updated;
}

/** Prefetch today's rates so the quick entry works offline later. */
export async function prefetchRates(currencies: string[]): Promise<void> {
  const today = todayISO();
  for (const c of currencies) {
    if (c !== 'EUR') await lookupRate(c, today).catch(() => undefined);
  }
}

// ---------- settlements ----------

/** Ticks an open item: books a settlement over exactly its amount and marks the share as settled. */
export async function settleItem(item: OpenItem, date: ISODate): Promise<void> {
  await db.transaction('rw', db.expenses, db.settlements, async () => {
    const e = await db.expenses.get(item.expense.id);
    if (!e) return;
    await db.settlements.add(settlementForItem(item, date));
    e.split.shares = e.split.shares.map((s) => (s.personId === item.debtorId ? { ...s, settled: true } : s));
    await db.expenses.put({ ...e, updatedAt: Date.now() });
  });
}

/** Removes the tick again, including the settlement it created. */
export async function unsettleItem(item: OpenItem): Promise<void> {
  await db.transaction('rw', db.expenses, db.settlements, async () => {
    await db.settlements.where('tripId').equals(item.expense.tripId)
      .filter((s) => s.expenseId === item.expense.id && s.fromPersonId === item.debtorId).delete();
    const e = await db.expenses.get(item.expense.id);
    if (!e) return;
    e.split.shares = e.split.shares.map((s) => (s.personId === item.debtorId ? { ...s, settled: false } : s));
    await db.expenses.put({ ...e, updatedAt: Date.now() });
  });
}

export async function addSettlement(s: Settlement): Promise<void> {
  await db.settlements.add(s);
}

export async function deleteSettlement(id: string): Promise<void> {
  await db.settlements.delete(id);
}

// ---------- categories ----------

export async function saveCategory(c: Category): Promise<void> {
  await db.categories.put(c);
}

/** Expenses that the new/changed category would match by its terms and that were not chosen by hand. */
export async function expensesMatchingCategory(category: Category, tripId: string): Promise<Expense[]> {
  const list = await db.expenses.where('tripId').equals(tripId).filter((e) => !e.deletedAt).toArray();
  return list.filter(
    (e) => e.categoryId !== category.id && e.categorySource === 'auto' && suggestCategory(e.description, [category], [])?.categoryId === category.id,
  );
}

export async function recategorize(expenseIds: string[], categoryId: string): Promise<void> {
  const now = Date.now();
  await db.expenses.where('id').anyOf(expenseIds).modify({ categoryId, updatedAt: now });
}

/** Deletes a category; its expenses and learned rules move to `targetId` (delete = merge into target). */
export async function deleteCategory(id: string, targetId: string): Promise<void> {
  if (id === OTHER_CATEGORY_ID || id === targetId) throw new Error('Diese Kategorie kann nicht gelöscht werden.');
  await db.transaction('rw', db.categories, db.expenses, db.learnedRules, async () => {
    const now = Date.now();
    await db.expenses.filter((e) => e.categoryId === id).modify({ categoryId: targetId, updatedAt: now });
    await db.learnedRules.filter((r) => r.categoryId === id).modify({ categoryId: targetId });
    await db.categories.delete(id);
  });
}
