import { describe, expect, it } from 'vitest';
import { nextMilestone, relativeDay, segmentSummary } from './milestone';
import { routesBetween } from './legs';
import { place, trip } from '../test/factory';

const places = [place('Bangkok', '2027-01-08', '2027-01-12'), place('Koh Chang', '2027-01-12', '2027-01-17')];
const legs = [{
  id: 'l', tripId: 't', fromPlaceId: 'Bangkok', toPlaceId: 'Koh Chang', modes: ['bus' as const, 'ferry' as const], note: '',
  segments: [{ mode: 'bus' as const, number: '921', departAt: '2027-01-12T08:30' }, { mode: 'ferry' as const, arriveAt: '2027-01-12T14:05' }],
}];
const routes = routesBetween(places, legs);
const t = trip({ outbound: [{ mode: 'flight', number: 'TG 921', departAt: '2027-01-07T22:10', arriveAt: '2027-01-08T15:00' }] });

describe('nextMilestone', () => {
  it('shows the departure before the trip, with flight details', () => {
    expect(nextMilestone(t, routes, '2026-12-28', '10:00')).toEqual({ when: 'Do, 7. Jan', time: '22:10', text: 'Abreise', detail: 'Flug TG 921 · an 15:00' });
    expect(nextMilestone(t, routes, '2027-01-06', '10:00')?.when).toBe('Morgen');
  });
  it('falls back to the trip start without a departure time', () => {
    expect(nextMilestone(trip(), [], '2027-01-05', '10:00')).toEqual({ when: 'In 3 Tagen', time: undefined, text: 'Abreise', detail: undefined });
  });
  it('moves on to the next change of place once the departure has passed', () => {
    expect(nextMilestone(t, routes, '2027-01-07', '23:00')).toMatchObject({ when: 'In 5 Tagen', text: 'Bus + Fähre/Boot nach Koh Chang', time: '8:30', detail: 'Bus 921 · an 14:05' });
    expect(nextMilestone(t, routes, '2027-01-12', '08:00')?.when).toBe('Heute');
  });
  it('ends with the journey home and then nothing', () => {
    expect(nextMilestone(t, routes, '2027-01-12', '09:00')).toMatchObject({ text: 'Rückreise', when: 'In 5 Tagen' });
    expect(nextMilestone(t, routes, '2027-01-18', '09:00')).toBeUndefined();
  });
});

describe('helpers', () => {
  it('relativeDay', () => {
    expect(relativeDay('2027-01-10', '2027-01-10')).toBe('Heute');
    expect(relativeDay('2027-01-13', '2027-01-10')).toBe('In 3 Tagen');
  });
  it('segmentSummary', () => {
    expect(segmentSummary([])).toBeUndefined();
    expect(segmentSummary([{ mode: 'train', number: ' ICE 5 ' }])).toBe('Bahn ICE 5');
    expect(segmentSummary([{ mode: 'bus', number: 'bus 7' }])).toBe('bus 7');
    expect(segmentSummary([
      { mode: 'flight', number: 'QR 72', to: 'Doha' },
      { mode: 'flight', number: 'QR 980', arriveAt: '2027-01-08T06:40' },
    ])).toBe('Flug QR 72 · Flug QR 980 · über Doha · an 6:40');
  });
});
