import { describe, expect, it } from 'vitest';
import { placeExpenses, routeExpenses, topCategories } from './mapStats';
import { exp, place, trip } from '../test/factory';

const places = [place('bkk', '2027-01-08', '2027-01-10'), place('kc', '2027-01-10', '2027-01-17')];
const t = trip();

describe('placeExpenses', () => {
  const list = [
    exp({ amountMinor: 3000, date: '2027-01-09', categoryId: 'food' }),
    exp({ amountMinor: 1000, date: '2027-01-12', categoryId: 'food' }),
    exp({ amountMinor: 8000, date: '2027-01-09', categoryId: 'room', period: { start: '2027-01-09', days: 4, mode: 'total' } }),
    exp({ amountMinor: 5000, date: '2026-12-01', categoryId: 'flight', isPrepaid: true }),
  ];
  it('counts day portions by the place of each day, without prepaid', () => {
    const bkk = placeExpenses(places[0]!, places, list, t, 'me');
    // food 30 + room nights 9. and 10.? 10. is the travel day → belongs to kc. So room: 1 night = 20
    expect(bkk.map((x) => Math.round(x.eur))).toEqual([3000, 2000]);
    const kc = placeExpenses(places[1]!, places, list, t, 'me');
    expect(kc.map((x) => Math.round(x.eur))).toEqual([6000, 1000]);
    expect(topCategories(kc)).toEqual([{ categoryId: 'room', eur: 6000 }, { categoryId: 'food', eur: 1000 }]);
  });
  it('lists expenses assigned to a route', () => {
    const r = routeExpenses('bkk>kc', [exp({ routeKey: 'bkk>kc', amountMinor: 700 }), exp()], t, 'me');
    expect(r.map((x) => x.eur)).toEqual([700]);
  });
});
