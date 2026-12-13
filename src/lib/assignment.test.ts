import { describe, expect, it } from 'vitest';
import { assignmentFields, assignmentOf, placeFraction, placeSharesOf } from './assignment';
import type { Place } from './types';

const mk = (id: string, from: string, to: string): Place => ({ id, tripId: 't', name: id, from, to, color: '#000' });
const places = [mk('bkk', '2027-01-08', '2027-01-12'), mk('kc', '2027-01-12', '2027-01-19')];

describe('assignment', () => {
  it('round-trips all kinds', () => {
    expect(assignmentOf(assignmentFields({ kind: 'auto' }))).toEqual({ kind: 'auto' });
    expect(assignmentOf(assignmentFields({ kind: 'place', placeId: 'kc' }))).toEqual({ kind: 'place', placeId: 'kc' });
    const route = { kind: 'route', key: 'bkk>kc', fromId: 'bkk', toId: 'kc' } as const;
    expect(assignmentOf(assignmentFields(route))).toEqual(route);
  });
  it('a route counts half to each place', () => {
    expect(assignmentFields({ kind: 'route', key: 'bkk>kc', fromId: 'bkk', toId: 'kc' }).placeShares).toEqual([
      { placeId: 'bkk', pct: 50 },
      { placeId: 'kc', pct: 50 },
    ]);
  });
  it('falls back to the place of the date', () => {
    expect(placeSharesOf({ date: '2027-01-09' }, places)).toEqual([{ placeId: 'bkk', pct: 100 }]);
    expect(placeSharesOf({ date: '2027-03-01' }, places)).toEqual([]);
  });
  it('explicit place wins over the date', () => {
    const e = { date: '2027-01-09', placeShares: [{ placeId: 'kc', pct: 100 }] };
    expect(placeFraction(e, places, 'kc')).toBe(1);
    expect(placeFraction(e, places, 'bkk')).toBe(0);
  });
  it('ignores shares of deleted places', () => {
    expect(placeSharesOf({ date: '2027-01-09', placeShares: [{ placeId: 'gone', pct: 100 }] }, places)).toEqual([{ placeId: 'bkk', pct: 100 }]);
  });
  it('custom percentages: 70/30', () => {
    const shares = [{ placeId: 'bkk', pct: 70 }, { placeId: 'kc', pct: 30 }];
    const e = { date: '2027-01-09', ...assignmentFields({ kind: 'custom', shares }) };
    expect(assignmentOf(e)).toEqual({ kind: 'custom', shares });
    expect(placeFraction(e, places, 'bkk')).toBeCloseTo(0.7);
    expect(placeFraction(e, places, 'kc')).toBeCloseTo(0.3);
  });
});
