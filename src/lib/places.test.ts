import { describe, expect, it } from 'vitest';
import { placeForDate, placesOnDate } from './places';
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
