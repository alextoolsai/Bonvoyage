import { describe, expect, it } from 'vitest';
import { dailyMinor, dayPortions, groupByListDate, periodEnd, portionOn } from './periods';
import { exp } from '../test/factory';

describe('periods', () => {
  it('a plain expense counts fully on its date', () => {
    expect(dayPortions(exp())).toEqual([{ date: '2027-01-10', fraction: 1, index: 0, of: 1 }]);
  });
  it('spreads a period evenly from its start', () => {
    const e = exp({ amountMinor: 8000, date: '2027-01-05', period: { start: '2027-01-12', days: 8, mode: 'total' } });
    const p = dayPortions(e);
    expect(p).toHaveLength(8);
    expect(p[0]).toEqual({ date: '2027-01-12', fraction: 1 / 8, index: 1, of: 8 });
    expect(p[7]!.date).toBe('2027-01-19');
    expect(p.reduce((s, x) => s + x.fraction, 0)).toBeCloseTo(1, 12);
    expect(periodEnd(e)).toBe('2027-01-19');
    expect(dailyMinor(e)).toBe(1000);
  });
  it('finds the portion of a day', () => {
    const e = exp({ period: { start: '2027-01-14', days: 10, mode: 'daily' } });
    expect(portionOn(e, '2027-01-16')).toMatchObject({ index: 3, of: 10 });
    expect(portionOn(e, '2027-01-13')).toBeUndefined();
    expect(portionOn(e, '2027-01-24')).toBeUndefined();
    expect(portionOn(exp(), '2027-01-10')).toMatchObject({ fraction: 1 });
  });
  it('lists a booked period on its booking date and on every period day', () => {
    const e = exp({ id: 'b', date: '2027-01-05', period: { start: '2027-01-12', days: 3, mode: 'total' } });
    const plain = exp({ id: 'p', date: '2027-01-12' });
    const g = groupByListDate([e, plain]);
    expect([...g.keys()].sort()).toEqual(['2027-01-05', '2027-01-12', '2027-01-13', '2027-01-14']);
    expect(g.get('2027-01-12')!.map((x) => x.id)).toEqual(['b', 'p']);
  });
});
