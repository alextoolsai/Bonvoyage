import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import { lookupRate, purgeOldTrash, refreshProvisionalRates, saveExpense } from './repo';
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
