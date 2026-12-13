import { describe, expect, it } from 'vitest';
import { analysisRange, analyze, comparePlaces, DEFAULT_FILTER as WITH_PREPAID } from './analysis';

const DEFAULT_FILTER = { ...WITH_PREPAID, prepaid: false };
import { splitEqual } from './split';
import { exp, place, trip } from '../test/factory';

const t = trip({ budgetAmount: 100000 }); // 1.000 €, 2027-01-08 … 17
const today = '2027-01-11';
const places = [place('bkk', '2027-01-08', '2027-01-10'), place('kc', '2027-01-10', '2027-01-17')];
const expenses = [
  exp({ amountMinor: 20000, isPrepaid: true, categoryId: 'flight', date: '2026-12-01' }),
  exp({ amountMinor: 3000, date: '2027-01-08', categoryId: 'food' }),
  exp({ amountMinor: 1000, date: '2027-01-09', categoryId: 'food', paymentMethod: 'card' }),
  exp({ amountMinor: 4000, date: '2027-01-10', categoryId: 'fun' }),
  exp({ amountMinor: 2000, date: '2027-01-11', categoryId: 'food', payerId: 'b', split: splitEqual(['me', 'b']) }),
  exp({ amountMinor: 8000, date: '2027-01-07', categoryId: 'room', period: { start: '2027-01-08', days: 8, mode: 'total' } }),
];

describe('analysisRange', () => {
  it('runs from trip start to today, never beyond the trip', () => {
    expect(analysisRange(t, places, { kind: 'all' }, today)).toEqual({ from: '2027-01-08', to: '2027-01-11' });
    expect(analysisRange(t, places, { kind: 'all' }, '2027-03-01')).toEqual({ from: '2027-01-08', to: '2027-01-17' });
    expect(analysisRange(t, places, { kind: 'all' }, '2027-01-01')).toBeUndefined();
    expect(analysisRange(t, places, { kind: 'last7' }, '2027-01-16')).toEqual({ from: '2027-01-10', to: '2027-01-16' });
    expect(analysisRange(t, places, { kind: 'place', placeId: 'kc' }, today)).toEqual({ from: '2027-01-10', to: '2027-01-11' });
  });
  it('counts only the place’s own days for its average', () => {
    const bkk = analyze(t, places, expenses, 'me', today, { ...DEFAULT_FILTER, period: { kind: 'place', placeId: 'bkk' } })!;
    expect(bkk.days).toBe(2);
    expect(bkk.avgPerDay).toBeCloseTo(3000);
  });
});

describe('analyze', () => {
  const a = analyze(t, places, expenses, 'me', today, DEFAULT_FILTER)!;
  it('sums on-site spending without prepaid, with day portions up to today', () => {
    // 30 + 10 + 40 + 10 (my half) + 4 × 10 room = 130 €
    expect(a.total).toBeCloseTo(13000);
    expect(a.days).toBe(4);
    expect(a.avgPerDay).toBeCloseTo(3250);
    expect(a.byCategory.get('room')).toBeCloseTo(4000);
    expect(a.byCategory.get('flight')).toBeUndefined();
  });
  it('groups the smallest categories as rest', () => {
    const two = analyze(t, places, expenses, 'me', today, DEFAULT_FILTER, 2)!;
    expect(two.slices.map((s) => s.categoryId)).toEqual(['food', 'fun', 'rest']);
    expect(two.slices.reduce((x, s) => x + s.eur, 0)).toBeCloseTo(13000);
  });
  it('builds day bars, target line and key figures', () => {
    expect(a.bars.map((b) => Math.round(b.eur))).toEqual([4000, 2000, 5000, 2000]);
    expect(a.bars[3]!.isToday).toBe(true);
    expect(a.targetPerDay).toBeCloseTo((100000 - 20000) / 10);
    expect(a.maxDay?.date).toBe('2027-01-10');
    expect(a.biggest?.eur).toBeCloseTo(4000);
    expect(a.cashShare).toBeCloseTo(12000 / 13000);
  });
  it('filters by payment, payer and scope', () => {
    expect(analyze(t, places, expenses, 'me', today, { ...DEFAULT_FILTER, payment: 'card' })!.total).toBeCloseTo(1000);
    expect(analyze(t, places, expenses, 'me', today, { ...DEFAULT_FILTER, payer: 'b' })!.total).toBeCloseTo(1000);
    expect(analyze(t, places, expenses, 'me', today, { ...DEFAULT_FILTER, payer: 'b', scope: 'group' })!.total).toBeCloseTo(2000);
  });
  it('computes card fees contained in the amounts', () => {
    const withFee = analyze(trip({ cardFeePct: 2 }), places, [exp({ amountMinor: 10000, paymentMethod: 'card', date: '2027-01-08' })], 'me', today, DEFAULT_FILTER)!;
    expect(withFee.total).toBeCloseTo(10200);
    expect(withFee.cardFees).toBeCloseTo(200);
  });
});

describe('comparePlaces', () => {
  it('compares per-day spending and names the biggest category difference', () => {
    const r = comparePlaces(t, places, expenses, 'me', today, DEFAULT_FILTER);
    // Bangkok: 8.+9. → (30+10+2×10)/2 = 30 €/day; Koh Chang: 10.+11. → (40+10+2×10)/2 = 35 €/day
    expect(r.rows.find((x) => x.place.id === 'bkk')!.perDay).toBeCloseTo(3000);
    expect(r.rows.find((x) => x.place.id === 'kc')!.perDay).toBeCloseTo(3500);
    expect(r.comparison?.cheaper.id).toBe('bkk');
    expect(r.comparison?.pct).toBeCloseTo(1 - 3000 / 3500);
    expect(r.comparison?.category?.categoryId).toBe('fun');
    expect(r.comparison?.category?.pct).toBeCloseTo(-1);
  });
});

describe('analyze with prepaid costs', () => {
  it('adds prepaid and already booked days to total and categories, but not to days', () => {
    const a = analyze(t, places, expenses, 'me', today, WITH_PREPAID)!;
    expect(a.prepaid).toBeCloseTo(20000);
    expect(a.booked).toBeCloseTo(4000); // room nights 12.–15. Jan
    expect(a.total).toBeCloseTo(37000);
    expect(a.avgPerDay).toBeCloseTo(3250);
    expect(a.byCategory.get('flight')).toBeCloseTo(20000);
    expect(a.bars.reduce((s, b) => s + b.eur, 0)).toBeCloseTo(13000);
  });
  it('shows prepaid and booked costs before the trip starts', () => {
    const a = analyze(t, places, expenses, 'me', '2026-12-20', WITH_PREPAID)!;
    expect(a.prepaid).toBeCloseTo(20000);
    expect(a.total).toBeCloseTo(37000);
    expect(a.days).toBe(0);
    expect(a.bars).toEqual([]);
    expect(a.avgPerDay).toBeUndefined();
    expect(analyze(t, places, expenses, 'me', '2026-12-20', DEFAULT_FILTER)).toBeUndefined();
  });
  it('ignores prepaid for a single place', () => {
    const kc = analyze(t, places, expenses, 'me', today, { ...WITH_PREPAID, period: { kind: 'place', placeId: 'kc' } })!;
    expect(kc.prepaid).toBe(0);
  });
  it('counts receipts dated before the trip like prepaid, even without the flag', () => {
    const a = analyze(t, places, [exp({ amountMinor: 5000, date: '2026-12-15', categoryId: 'gear' })], 'me', '2026-12-20', WITH_PREPAID)!;
    expect(a.prepaid).toBeCloseTo(5000);
    expect(a.byCategory.get('gear')).toBeCloseTo(5000);
  });
});
