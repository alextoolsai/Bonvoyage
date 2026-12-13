import { describe, expect, it } from 'vitest';
import { unproject, curvePath, distanceKm, exactCity, fitView, fold, parseCities, project, searchCities } from './geo';

const cities = parseCities(['Bangkok|TH|13.75|100.50|5104', 'Munich|DE|48.14|11.58|1505', 'Chiang Mai|TH|18.79|98.99|127', 'Bangkok Noi|TH|13.76|100.48|117', 'Đà Nẵng;Da Nang|VN|16.07|108.22|752', ''].join('\n'));

describe('projection and view', () => {
  it('projects the equator to y = 0 and north upwards', () => {
    expect(project({ lat: 0, lon: 10 }).x).toBe(10);
    expect(project({ lat: 0, lon: 10 }).y).toBeCloseTo(0);
    expect(project({ lat: 45, lon: 0 }).y).toBeLessThan(0);
  });
  it('fits all points with padding in the viewport ratio', () => {
    const v = fitView([{ lat: 13.75, lon: 100.5 }, { lat: 18.79, lon: 98.99 }], 0.75);
    expect(v.w / v.h).toBeCloseTo(0.75);
    const a = project({ lat: 13.75, lon: 100.5 }), b = project({ lat: 18.79, lon: 98.99 });
    for (const p of [a, b]) {
      expect(p.x).toBeGreaterThan(v.x);
      expect(p.x).toBeLessThan(v.x + v.w);
      expect(p.y).toBeGreaterThan(v.y);
      expect(p.y).toBeLessThan(v.y + v.h);
    }
  });
  it('unprojects back to lat/lon', () => {
    const ll = unproject(project({ lat: 13.75, lon: 100.5 }));
    expect(ll.lat).toBeCloseTo(13.75);
    expect(ll.lon).toBeCloseTo(100.5);
  });
  it('does not zoom in endlessly on a single place', () => {
    expect(fitView([{ lat: 10, lon: 10 }], 1).w).toBeGreaterThanOrEqual(6);
  });
});

describe('routes', () => {
  it('bends the curve and returns its middle', () => {
    const { d, mid } = curvePath({ x: 0, y: 0 }, { x: 10, y: 0 }, 0.2);
    expect(d).toBe('M0 0Q5 2 10 0');
    expect(mid).toEqual({ x: 5, y: 1 });
  });
  it('measures distances', () => {
    expect(distanceKm({ lat: 48.14, lon: 11.58 }, { lat: 13.75, lon: 100.5 })).toBeGreaterThan(8600);
    expect(distanceKm({ lat: 48.14, lon: 11.58 }, { lat: 13.75, lon: 100.5 })).toBeLessThan(8900);
  });
});

describe('city search', () => {
  it('folds accents', () => expect(fold(' Đà Nẵng ')).toBe('đa nang'));
  it('finds exact, German and prefix matches, big cities first', () => {
    expect(searchCities(cities, 'bangkok').map((c) => c.name)).toEqual(['Bangkok', 'Bangkok Noi']);
    expect(searchCities(cities, 'München')[0]?.name).toBe('Munich');
    expect(searchCities(cities, 'chiang')[0]?.name).toBe('Chiang Mai');
    expect(searchCities(cities, 'da nang')[0]?.name).toBe('Đà Nẵng');
    expect(searchCities(cities, 'x')).toEqual([]);
  });
  it('only places pins automatically on exact names', () => {
    expect(exactCity(cities, 'Chiang Mai')?.country).toBe('TH');
    expect(exactCity(cities, 'Chiang')).toBeUndefined();
  });
});
