import { describe, expect, it } from 'vitest';
import { clampView, lerpView, panBy, transformBetween, zoomAt } from './mapView';

const size = { w: 400, h: 800 };
const v = { x: 90, y: -20, w: 20, h: 40 };

describe('mapView', () => {
  it('zooms around the finger position', () => {
    const z = zoomAt(v, 100, 200, 2, size);
    expect(z.w).toBeCloseTo(10);
    // the world point under (100, 200) stays there
    const before = { x: v.x + (100 / 400) * v.w, y: v.y + (200 / 800) * v.h };
    const after = { x: z.x + (100 / 400) * z.w, y: z.y + (200 / 800) * z.h };
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });
  it('pans with the finger', () => {
    expect(panBy(v, 40, -80, size)).toEqual({ x: 88, y: -16, w: 20, h: 40 });
  });
  it('maps a drawn view onto the live view with one transform', () => {
    const live = zoomAt(panBy(v, 30, 10, size), 50, 60, 1.7, size);
    const t = transformBetween(v, live, size);
    const p = { x: 97, y: -5 };
    const sDrawn = { x: ((p.x - v.x) / v.w) * size.w, y: ((p.y - v.y) / v.h) * size.h };
    const sLive = { x: ((p.x - live.x) / live.w) * size.w, y: ((p.y - live.y) / live.h) * size.h };
    expect(sDrawn.x * t.k + t.tx).toBeCloseTo(sLive.x);
    expect(sDrawn.y * t.k + t.ty).toBeCloseTo(sLive.y);
  });
  it('limits zoom and keeps the centre over the world', () => {
    const c = clampView({ x: 1000, y: -900, w: 2000, h: 4000 });
    expect(c.w).toBe(420);
    expect(c.x + c.w / 2).toBe(200);
    expect(c.h / c.w).toBeCloseTo(2);
  });
  it('interpolates between views', () => {
    const b = { x: 0, y: 0, w: 80, h: 160 };
    expect(lerpView(v, b, 0)).toEqual(v);
    const m = lerpView(v, b, 0.5);
    expect(m.w).toBeCloseTo(40);
    expect(lerpView(v, b, 1).x).toBeCloseTo(0);
  });
});
