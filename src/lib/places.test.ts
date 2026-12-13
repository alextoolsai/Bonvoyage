import { describe, expect, it } from 'vitest';
import { placeForDate, placesOnDate } from './places';
import { placeWindow as pw } from './places';
import type { Place } from './types';

const mk = (id: string, from: string, to: string): Place => ({ id, tripId: 't', name: id, from, to, color: '#000' });
const places = [mk('bkk', '2027-01-08', '2027-01-12'), mk('kc', '2027-01-12', '2027-01-19'), mk('cm', '2027-01-20', '2027-01-31')];

describe('placeForDate', () => {
  it('finds the place of a date', () => {
    expect(placeForDate(places, '2027-01-09')?.id).toBe('bkk');
    expect(placeForDate(places, '2027-01-25')?.id).toBe('cm');
  });
  it('prefers the arrival place on travel days', () => {
    expect(placeForDate(places, '2027-01-12')?.id).toBe('kc');
    expect(placesOnDate(places, '2027-01-12').map((p) => p.id)).toEqual(['bkk', 'kc']);
  });
  it('returns undefined outside all periods', () => {
    expect(placeForDate(places, '2027-02-05')).toBeUndefined();
  });
});

describe('placeWindow', () => {
  const ps = ['A:01-01:01-03', 'B:01-03:01-05', 'C:01-05:01-07', 'D:01-07:01-09', 'E:01-09:01-11'].map((x) => {
    const [id, f, t2] = x.split(':');
    return { id: id!, tripId: 't', name: id!, from: `2027-${f}`, to: `2027-${t2}`, color: '' };
  });
  const ids = (today: string) => pw(ps, today).map((p) => p.id).join('');
  it('shows previous, current and next place', () => {
    expect(ids('2027-01-08')).toBe('CDE');
    expect(ids('2027-01-06')).toBe('BCD');
  });
  it('shows the first places before and the last ones after the trip', () => {
    expect(ids('2026-12-20')).toBe('ABC');
    expect(ids('2027-01-02')).toBe('ABC');
    expect(ids('2027-02-01')).toBe('CDE');
  });
  it('keeps short lists as they are', () => {
    expect(pw(ps.slice(0, 2), '2027-01-01')).toHaveLength(2);
  });
});
