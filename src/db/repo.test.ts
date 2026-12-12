import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import { createTrip, deleteTrip, getSetting, lookupRate, purgeOldTrash, refreshProvisionalRates, saveExpense, savePlace, SETTING_ACTIVE_TRIP } from './repo';
import { splitOnlyMe } from '../lib/split';
import type { Expense } from '../lib/types';

const ok = (date: string, rate: number) =>
  Promise.resolve(new Response(JSON.stringify([{ date, base: 'EUR', quote: 'THB', rate }]), { status: 200 }));

beforeEach(async () => {
  await db.delete();
  await db.open();
});
afterEach(() => vi.unstubAllGlobals());

const expense = (over: Partial<Expense>): Expense => ({
  id: crypto.randomUUID(), tripId: 't', date: '2026-12-01', description: 'x', amountMinor: 100, currency: 'THB',
  rate: 37, rateIsManual: false, rateIsProvisional: false, categoryId: 'c', categorySource: 'auto',
  paymentMethod: 'cash', isPrepaid: false, isPrivate: false, payerId: 'me', split: splitOnlyMe('me'), note: '',
  createdAt: 0, updatedAt: 0, createdBy: 'me', ...over,
});

describe('lookupRate', () => {
  it('seeds 20 categories', async () => {
    expect(await db.categories.count()).toBe(20);
  });

  it('fetches, caches final rates and uses the cache afterwards', async () => {
    const fetchMock = vi.fn(() => ok('2026-12-04', 36.783));
    vi.stubGlobal('fetch', fetchMock);
    const r1 = await lookupRate('THB', '2026-12-06');
    expect(r1).toMatchObject({ rate: 36.783, provisional: false, source: 'ecb' });
    const r2 = await lookupRate('THB', '2026-12-06');
    expect(r2?.source).toBe('cache');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falls back to the last known rate offline and marks it provisional', async () => {
    vi.stubGlobal('fetch', vi.fn(() => ok('2026-12-04', 36.783)));
    await lookupRate('THB', '2026-12-04');
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))));
    const r = await lookupRate('THB', '2026-12-09');
    expect(r).toMatchObject({ rate: 36.783, provisional: true, source: 'fallback' });
  });

  it('returns undefined when nothing is known offline', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))));
    expect(await lookupRate('THB', '2026-12-09')).toBeUndefined();
  });

  it('EUR is always 1', async () => {
    expect((await lookupRate('EUR', '2026-12-09'))?.rate).toBe(1);
  });

  it('refreshes provisional rates but never manual ones', async () => {
    await saveExpense(expense({ id: 'a', rateIsProvisional: true }));
    await saveExpense(expense({ id: 'b', rateIsProvisional: true, rateIsManual: true, rate: 40 }));
    vi.stubGlobal('fetch', vi.fn(() => ok('2026-12-01', 36.9)));
    expect(await refreshProvisionalRates()).toBe(1);
    expect(await db.expenses.get('a')).toMatchObject({ rate: 36.9, rateIsProvisional: false });
    expect(await db.expenses.get('b')).toMatchObject({ rate: 40 });
  });
});

describe('trash', () => {
  it('purges only expenses deleted more than 30 days ago', async () => {
    const now = Date.now();
    await saveExpense(expense({ id: 'old', deletedAt: now - 31 * 86_400_000 }));
    await saveExpense(expense({ id: 'new', deletedAt: now - 5 * 86_400_000 }));
    await saveExpense(expense({ id: 'live' }));
    expect(await purgeOldTrash(now)).toBe(1);
    expect((await db.expenses.toArray()).map((e) => e.id).sort()).toEqual(['live', 'new']);
  });
});

describe('deleteTrip', () => {
  it('removes the trip with places and expenses, keeps others and switches the active trip', async () => {
    const a = await createTrip({ name: 'A', startDate: '2027-01-01', endDate: '2027-01-10', currency: 'THB', companionName: 'B', cardFeePct: 0 });
    await new Promise((r) => setTimeout(r, 2));
    const b = await createTrip({ name: 'B', startDate: '2027-03-01', endDate: '2027-03-10', currency: 'THB', cardFeePct: 0 });
    await savePlace({ id: 'p1', tripId: b.id, name: 'X', from: '2027-03-01', to: '2027-03-10', color: '#000' });
    await saveExpense(expense({ id: 'eb', tripId: b.id }));
    await db.legs.put({ id: 'l1', tripId: b.id, fromPlaceId: 'p1', toPlaceId: 'p2', modes: ['bus'], note: '' });
    await saveExpense(expense({ id: 'eb2', tripId: b.id, deletedAt: Date.now() }));
    await saveExpense(expense({ id: 'ea', tripId: a.id }));
    expect(await getSetting(SETTING_ACTIVE_TRIP, '')).toBe(b.id);

    await deleteTrip(b.id);

    expect(await db.trips.get(b.id)).toBeUndefined();
    expect(await db.places.count()).toBe(0);
    expect(await db.legs.count()).toBe(0);
    expect((await db.expenses.toArray()).map((e) => e.id)).toEqual(['ea']);
    expect(await getSetting(SETTING_ACTIVE_TRIP, '')).toBe(a.id);
    expect(await db.persons.count()).toBe(2); // me + companion stay in the address book

    await deleteTrip(a.id);
    expect(await db.settings.get(SETTING_ACTIVE_TRIP)).toBeUndefined();
  });
});
