import { describe, expect, it } from 'vitest';
import { interleave, routeKey, routesBetween, routesOnDate } from './legs';
import type { Leg, Place } from './types';

const mk = (id: string, from: string, to: string): Place => ({ id, tripId: 't', name: id, from, to, color: '#000' });
const places = [mk('cm', '2027-01-20', '2027-01-31'), mk('bkk', '2027-01-08', '2027-01-12'), mk('kc', '2027-01-12', '2027-01-19')];

describe('routes between places', () => {
  it('connects consecutive places in date order with default dates', () => {
    const r = routesBetween(places, []);
    expect(r.map((x) => x.key)).toEqual([routeKey('bkk', 'kc'), routeKey('kc', 'cm')]);
    expect(r.map((x) => x.date)).toEqual(['2027-01-12', '2027-01-20']);
    expect(r[0]!.leg).toBeUndefined();
  });
  it('attaches saved legs and their date', () => {
    const leg: Leg = { id: 'l', tripId: 't', fromPlaceId: 'kc', toPlaceId: 'cm', modes: ['flight'], date: '2027-01-19', note: '' };
    const r = routesBetween(places, [leg]);
    expect(r[1]!.leg?.modes).toEqual(['flight']);
    expect(r[1]!.date).toBe('2027-01-19');
    expect(routesOnDate(r, '2027-01-19').map((x) => x.key)).toEqual([routeKey('kc', 'cm')]);
  });
  it('ignores legs of pairs that are no longer consecutive', () => {
    const stale: Leg = { id: 's', tripId: 't', fromPlaceId: 'bkk', toPlaceId: 'cm', modes: ['bus'], note: '' };
    expect(routesBetween(places, [stale]).every((r) => !r.leg)).toBe(true);
  });
  it('interleaves places and routes', () => {
    expect(interleave(places, []).map((x) => (x.kind === 'place' ? x.place.id : '→'))).toEqual(['bkk', '→', 'kc', '→', 'cm']);
    expect(interleave([places[0]!], [])).toHaveLength(1);
    expect(interleave([], [])).toHaveLength(0);
  });
});
