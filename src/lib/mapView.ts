import { project, type Pt, type View } from './geo';

/** Pan/zoom maths for the map, kept free of React so it can be tested. */

export const MIN_W = 0.4;
export const MAX_W = 420;
const TOP = project({ lat: 78, lon: 0 }).y;
const BOTTOM = project({ lat: -62, lon: 0 }).y;

/** Keeps the zoom within limits and the centre over the world (no endless empty sea). */
export function clampView(v: View): View {
  const w = Math.min(MAX_W, Math.max(MIN_W, v.w));
  const h = v.h * (w / v.w);
  const cx = Math.min(200, Math.max(-200, v.x + v.w / 2));
  const cy = Math.min(BOTTOM, Math.max(TOP, v.y + v.h / 2));
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/** Zoom by `factor` (>1 = closer) keeping the screen point (sx, sy) in place. */
export function zoomAt(v: View, sx: number, sy: number, factor: number, size: { w: number; h: number }): View {
  const w = Math.min(MAX_W, Math.max(MIN_W, v.w / factor));
  const f = w / v.w;
  const cx = v.x + (sx / size.w) * v.w, cy = v.y + (sy / size.h) * v.h;
  return { x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f, w, h: v.h * f };
}

/** Move the view by a screen distance in px. */
export function panBy(v: View, dx: number, dy: number, size: { w: number; h: number }): View {
  return { ...v, x: v.x - (dx / size.w) * v.w, y: v.y - (dy / size.h) * v.h };
}

/**
 * CSS transform that makes content drawn for view `drawn` look like view `live`.
 * Used while dragging so the page is not redrawn on every finger movement.
 */
export function transformBetween(drawn: View, live: View, size: { w: number; h: number }): { tx: number; ty: number; k: number } {
  return { k: drawn.w / live.w, tx: ((drawn.x - live.x) / live.w) * size.w, ty: ((drawn.y - live.y) / live.h) * size.h };
}

/** In-between view for animations; zoom is interpolated on a log scale so it feels even. */
export function lerpView(a: View, b: View, t: number): View {
  const w = a.w * Math.pow(b.w / a.w, t);
  const h = w * (a.h / a.w);
  const cx = a.x + a.w / 2 + (b.x + b.w / 2 - (a.x + a.w / 2)) * t;
  const cy = a.y + a.h / 2 + (b.y + b.h / 2 - (a.y + a.h / 2)) * t;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/** Graticule (every `step` degrees) as an SVG path in world units. */
export function graticule(step = 15): string {
  let d = '';
  for (let lon = -180; lon <= 180; lon += step) d += `M${lon} ${TOP - 40}V${BOTTOM + 60}`;
  for (let lat = -60; lat <= 75; lat += step) {
    const y = project({ lat, lon: 0 }).y.toFixed(2);
    d += `M-200 ${y}H200`;
  }
  return d;
}

export type { Pt };
