import { describe, expect, it } from 'vitest';
import { budgetStatus, budgetTotal, placeStats, subBudgets } from './budget';
import { splitEqual } from './split';
import { exp, place, trip } from '../test/factory';

// Trip 2027-01-08 … 17 (10 days). Today = 2027-01-11 → day 4, 6 days after today, 7 incl. today.
const today = '2027-01-11';

describe('budgetTotal', () => {
  it('supports total and daily mode', () => {
    expect(budgetTotal(trip({ budgetAmount: 100000 }))).toBe(100000);
    expect(budgetTotal(trip({ budgetMode: 'daily', budgetAmount: 5000 }))).toBe(50000);
    expect(budgetTotal(trip())).toBe(0);
  });
});

describe('budgetStatus', () => {
  const t = trip({ budgetAmount: 100000 }); // 1.000 €
  const expenses = [
    exp({ amountMinor: 40000, isPrepaid: true, date: '2026-12-01' }), // flight 400 €
    exp({ amountMinor: 3000, date: '2027-01-08' }),
    exp({ amountMinor: 5000, date: '2027-01-10' }),
    exp({ amountMinor: 2000, date: '2027-01-11' }), // today
    // bungalow 10 nights à 20 € from 01-08 → 4 portions so far (one today), 6 in the future
    exp({ amountMinor: 20000, date: '2027-01-07', period: { start: '2027-01-08', days: 10, mode: 'daily' } }),
  ];
  const s = budgetStatus(t, expenses, 'me', today);

  it('splits prepaid, so far and fixed future', () => {
    expect(s.pastDays).toBe(4);
    expect(s.restDays).toBe(6);
    expect(s.restDaysInclToday).toBe(7);
    expect(s.prepaid).toBeCloseTo(40000);
    expect(s.soFar).toBeCloseTo(3000 + 5000 + 2000 + 4 * 2000);
    expect(s.spentToday).toBeCloseTo(2000 + 2000);
    expect(s.soFarUntilYesterday).toBeCloseTo(3000 + 5000 + 3 * 2000);
    expect(s.fixedFuture).toBeCloseTo(6 * 2000);
  });

  it('forecasts with the variable daily average (without period items)', () => {
    expect(s.variablePerDay).toBeCloseTo(10000 / 4);
    // 400 + 180 + 120 + 25 × 6 = 850 €
    expect(s.forecast).toBeCloseTo(40000 + 18000 + 12000 + 2500 * 6);
    expect(s.warning).toBe('none');
    expect(s.forecastProvisional).toBe(false);
  });

  it('computes what is still available today', () => {
    // (1000 − 400 − 140 − 120) ÷ 7 = 48,57 € target, minus 40 € spent today
    expect(s.dailyTarget).toBeCloseTo((100000 - 40000 - 14000 - 12000) / 7);
    expect(s.availableToday).toBeCloseTo((100000 - 40000 - 14000 - 12000) / 7 - 4000);
  });

  it('warns yellow from 90 % and red from 100 % with savings per day', () => {
    expect(budgetStatus(trip({ budgetAmount: 90000 }), expenses, 'me', today).warning).toBe('yellow');
    const red = budgetStatus(trip({ budgetAmount: 80000 }), expenses, 'me', today);
    expect(red.warning).toBe('red');
    expect(red.savePerDay).toBeCloseTo((85000 - 80000) / 7);
  });

  it('marks the first two days as provisional', () => {
    expect(budgetStatus(t, expenses, 'me', '2027-01-09').forecastProvisional).toBe(true);
  });

  it('before the trip: no forecast, target over all days', () => {
    const b = budgetStatus(t, expenses.filter((e) => e.isPrepaid), 'me', '2027-01-01');
    expect(b.pastDays).toBe(0);
    expect(b.forecast).toBeUndefined();
    expect(b.dailyTarget).toBeCloseTo(60000 / 10);
  });

  it('after the trip: nothing available any more', () => {
    const a = budgetStatus(t, expenses, 'me', '2027-02-01');
    expect(a.pastDays).toBe(10);
    expect(a.restDays).toBe(0);
    expect(a.availableToday).toBeUndefined();
    expect(a.forecast).toBeCloseTo(40000 + 10000 + 20000);
  });

  it('uses my share by default and the whole group on request', () => {
    const shared = [exp({ amountMinor: 4000, split: splitEqual(['me', 'b']) })];
    expect(budgetStatus(t, shared, 'me', today).soFar).toBeCloseTo(2000);
    expect(budgetStatus(t, shared, 'me', today, 'group').soFar).toBeCloseTo(4000);
  });
});

describe('placeStats', () => {
  const places = [place('bkk', '2027-01-08', '2027-01-10'), place('kc', '2027-01-10', '2027-01-17')];
  it('counts day portions per place and days per place', () => {
    const expenses = [
      exp({ amountMinor: 3000, date: '2027-01-08' }),
      exp({ amountMinor: 1000, date: '2027-01-10' }), // transition day → later place
      exp({ amountMinor: 900, date: '2027-01-09', placeShares: [{ placeId: 'kc', pct: 100 }] }),
      exp({ amountMinor: 2000, period: { start: '2027-01-08', days: 4, mode: 'total' } }), // 500/day
    ];
    const bkk = placeStats(places[0]!, places, expenses, trip(), 'me', today);
    expect(bkk.days).toBe(2);
    expect(bkk.spent).toBeCloseTo(3000 + 2 * 500);
    expect(bkk.perDay).toBeCloseTo(2000);
    const kc = placeStats(places[1]!, places, expenses, trip(), 'me', today);
    expect(kc.days).toBe(2);
    expect(kc.spent).toBeCloseTo(1000 + 900 + 2 * 500);
    expect(kc.isCurrent).toBe(true);
  });
});

describe('subBudgets', () => {
  const places = [{ ...place('bkk', '2027-01-08', '2027-01-10'), budget: 10000 }, place('kc', '2027-01-10', '2027-01-17')];
  it('counts booked day portions per place and everything per category', () => {
    const expenses = [
      exp({ amountMinor: 3000, date: '2027-01-08', categoryId: 'food' }),
      exp({ amountMinor: 2000, date: '2027-01-12', categoryId: 'food' }),
      exp({ amountMinor: 900, date: '2027-01-09', categoryId: 'ins', isPrepaid: true }),
      exp({ amountMinor: 4000, categoryId: 'room', period: { start: '2027-01-08', days: 4, mode: 'total' } }), // 2 days bkk, 2 kc
    ];
    const rows = subBudgets(trip({ categoryBudgets: { food: 4000, ins: 0 } }), places, expenses, 'me');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ kind: 'place', id: 'bkk', budget: 10000 });
    expect(rows[0]!.spent).toBeCloseTo(3000 + 2000);
    expect(rows[1]).toMatchObject({ kind: 'category', id: 'food', budget: 4000 });
    expect(rows[1]!.spent).toBeCloseTo(5000);
  });
});
