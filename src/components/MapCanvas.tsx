import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { curvePath, fitView, project, unproject, type LatLon, type Pt, type View } from '../lib/geo';
import { clampView, easeOutCubic, graticule, lerpView, panBy, transformBetween, zoomAt } from '../lib/mapView';
import type { TransportMode } from '../lib/types';
import { loadCountries, type CountryShape } from '../lib/worldMap';
import { TransportIcon } from './TransportIcon';

export interface MapPin {
  id: string;
  at: LatLon;
  color: string;
  /** Number inside the pin, or an emoji for home. */
  badge: string;
  label: string;
  state: 'past' | 'now' | 'future' | 'home';
  /** Diameter in px. */
  size: number;
}

export interface MapLine {
  id: string;
  from: LatLon;
  to: LatLon;
  modes: TransportMode[];
  /** Done, current or planned (planned lines are lighter). */
  done: boolean;
}

const DRAW_STEP_MS = 260;
const TAP_SLOP = 8;
const GRID = graticule(15);

/**
 * Own vector map (no map service): country outlines from Natural Earth, pins and curved routes on top.
 * Drag, pinch, double-tap or the +/− buttons to move; a flick keeps gliding. In pick mode a tap returns the position.
 *
 * Smoothness: while a finger moves, the drawn layer is only shifted/scaled with a CSS transform (GPU);
 * the map is redrawn once the movement ends.
 */
export function MapCanvas({
  pins, lines, onPin, onLine, onPick, picked, fitKey, focus, controls, children,
}: {
  pins: MapPin[];
  lines: MapLine[];
  /** Points to fit the view to (default: all pins). */
  focus?: LatLon[];
  onPin?: (id: string) => void;
  onLine?: (id: string) => void;
  onPick?: (at: LatLon) => void;
  picked?: LatLon;
  /** Change it to fly to the fitted view again. */
  fitKey?: string | number;
  /** Extra round buttons below the zoom buttons. */
  controls?: ReactNode;
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View | null>(null); // the view the layer is drawn for
  const [countries, setCountries] = useState<CountryShape[] | null>(null);
  const [drawn, setDrawn] = useState(false);
  const live = useRef<View | null>(null); // what the user sees right now
  const drawnRef = useRef<View | null>(null);
  drawnRef.current = view;
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const raf = useRef<number | null>(null);

  useEffect(() => { void loadCountries().then(setCountries); }, []);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const points = useMemo(() => (focus?.length ? focus : [...pins.map((p) => p.at), ...(picked ? [picked] : [])]), [focus, pins, picked]);
  const fitted = () => clampView(fitView(points, sizeRef.current.w / sizeRef.current.h, 0.22, points.length > 1 ? 4 : 30));

  /** Show view v immediately (transform only, no redraw). */
  const apply = (v: View) => {
    const c = clampView(v);
    live.current = c;
    const d = drawnRef.current, el = layer.current;
    if (!d || !el) return;
    const t = transformBetween(d, c, sizeRef.current);
    el.style.willChange = 'transform';
    el.style.transform = `translate3d(${t.tx}px, ${t.ty}px, 0) scale(${t.k})`;
    el.style.setProperty('--inv', String(1 / t.k));
  };
  /** Redraw the map for the current view. */
  const commit = () => { if (live.current) setView(live.current); };
  const stop = () => { if (raf.current !== null) cancelAnimationFrame(raf.current); raf.current = null; };
  const animateTo = (target: View, ms = 450) => {
    stop();
    const from = live.current;
    if (!from) return;
    const to = clampView(target);
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      apply(lerpView(from, to, easeOutCubic(t)));
      if (t < 1) raf.current = requestAnimationFrame(step);
      else { raf.current = null; commit(); }
    };
    raf.current = requestAnimationFrame(step);
  };

  // After a redraw the layer is exactly right: remove the temporary transform before the browser paints.
  useLayoutEffect(() => {
    const el = layer.current;
    if (!el || !view) return;
    if (live.current && live.current !== view) apply(live.current);
    else { el.style.transform = ''; el.style.willChange = ''; el.style.setProperty('--inv', '1'); }
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  // First view once the size is known; later fitKey changes fly there.
  const firstFit = useRef(true);
  useEffect(() => {
    if (!size.w || !size.h) return;
    if (firstFit.current || !live.current) {
      firstFit.current = false;
      const v = fitted();
      live.current = v;
      setView(v);
    } else animateTo(fitted(), 650);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w > 0 && size.h > 0, fitKey]);
  // Size changes (rotation): keep the centre, adapt the aspect ratio.
  useEffect(() => {
    const v = live.current;
    if (!v || !size.w || !size.h) return;
    const h = v.w * (size.h / size.w);
    if (Math.abs(h - v.h) < 1e-9) return;
    const nv = { ...v, y: v.y + v.h / 2 - h / 2, h };
    live.current = nv;
    setView(nv);
  }, [size.w, size.h]);
  useEffect(() => {
    if (!view || !countries) return;
    const t = setTimeout(() => setDrawn(true), 80);
    return () => clearTimeout(t);
  }, [view !== null, countries !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => stop, []);

  // ---- gestures ----
  const pointers = useRef(new Map<number, Pt>());
  const moved = useRef(0);
  const last = useRef<{ mid: Pt; dist: number } | null>(null);
  const velocity = useRef({ x: 0, y: 0, t: 0 });
  const lastTap = useRef<{ t: number; p: Pt } | null>(null);
  const local = (e: { clientX: number; clientY: number }): Pt => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const gestureState = () => {
    const ps = [...pointers.current.values()];
    if (ps.length === 1) return { mid: ps[0]!, dist: 0 };
    const [a, b] = ps as [Pt, Pt];
    return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dist: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const glide = () => {
    let { x: vx, y: vy } = velocity.current;
    let prev = performance.now();
    const step = (now: number) => {
      const dt = Math.min(40, now - prev);
      prev = now;
      const decay = Math.pow(0.93, dt / 16);
      vx *= decay;
      vy *= decay;
      if (live.current) apply(panBy(live.current, vx * dt, vy * dt, sizeRef.current));
      if (Math.hypot(vx, vy) > 0.02) raf.current = requestAnimationFrame(step);
      else { raf.current = null; commit(); }
    };
    stop();
    raf.current = requestAnimationFrame(step);
  };

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if ((e.target as Element).closest('.map-ctrl, .map-overlay')) return;
      if (raf.current !== null) { stop(); commit(); moved.current = TAP_SLOP; } // a touch stops gliding, and is no tap
      else if (pointers.current.size === 0) moved.current = 0;
      pointers.current.set(e.pointerId, local(e));
      last.current = gestureState();
      velocity.current = { x: 0, y: 0, t: performance.now() };
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!pointers.current.has(e.pointerId) || !live.current) return;
      pointers.current.set(e.pointerId, local(e));
      const now = gestureState();
      const prev = last.current ?? now;
      const dx = now.mid.x - prev.mid.x, dy = now.mid.y - prev.mid.y;
      moved.current += Math.abs(dx) + Math.abs(dy);
      if (moved.current > TAP_SLOP && !box.current?.hasPointerCapture(e.pointerId)) box.current?.setPointerCapture(e.pointerId);
      let v = panBy(live.current, dx, dy, size);
      if (now.dist && prev.dist) {
        v = zoomAt(v, now.mid.x, now.mid.y, now.dist / prev.dist, size);
        moved.current += TAP_SLOP;
      }
      const t = performance.now(), dt = Math.max(1, t - velocity.current.t);
      // smoothed finger speed in px/ms, for the glide after letting go
      velocity.current = { x: 0.6 * (dx / dt) + 0.4 * velocity.current.x, y: 0.6 * (dy / dt) + 0.4 * velocity.current.y, t };
      last.current = now;
      apply(v);
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (!pointers.current.has(e.pointerId)) return;
      const single = pointers.current.size === 1;
      pointers.current.delete(e.pointerId);
      last.current = pointers.current.size ? gestureState() : null;
      if (pointers.current.size) { velocity.current = { x: 0, y: 0, t: performance.now() }; return; }
      if (single && moved.current < TAP_SLOP) {
        const p = local(e);
        const onTarget = (e.target as Element).closest('.map-pin, .map-mode') !== null;
        const t = performance.now();
        const lt = lastTap.current;
        if (!onTarget && lt && t - lt.t < 320 && Math.hypot(lt.p.x - p.x, lt.p.y - p.y) < 30) {
          lastTap.current = null;
          if (live.current) animateTo(zoomAt(live.current, p.x, p.y, 2.2, size), 380);
          return;
        }
        lastTap.current = { t, p };
        if (!onTarget && onPick && live.current) onPick(unproject({ x: live.current.x + (p.x / size.w) * live.current.w, y: live.current.y + (p.y / size.h) * live.current.h }));
        return;
      }
      const speed = Math.hypot(velocity.current.x, velocity.current.y);
      if (performance.now() - velocity.current.t < 60 && speed > 0.25) glide();
      else commit();
    },
    onPointerCancel: (e: React.PointerEvent) => {
      pointers.current.delete(e.pointerId);
      last.current = null;
      if (!pointers.current.size) commit();
    },
    // A drag must not count as a tap on a pin or route.
    onClickCapture: (e: React.MouseEvent) => {
      if (moved.current >= TAP_SLOP && !(e.target as Element).closest('.map-ctrl, .map-overlay')) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
  };

  // Mouse wheel / trackpad: needs a non-passive listener so the page does not scroll.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (e: WheelEvent) => {
      if (!live.current) return;
      e.preventDefault();
      stop();
      const p = local(e);
      apply(zoomAt(live.current, p.x, p.y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), sizeRef.current));
      clearTimeout(timer);
      timer = setTimeout(commit, 160);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => { el.removeEventListener('wheel', onWheel); clearTimeout(timer); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomButton = (factor: number) => { if (live.current) animateTo(zoomAt(live.current, size.w / 2, size.h / 2, factor, size), 320); };

  const S = (p: Pt): Pt => (view ? { x: ((p.x - view.x) / view.w) * size.w, y: ((p.y - view.y) / view.h) * size.h } : p);
  // Draw countries within one screen around the view, so dragging never shows empty sea.
  const visible = useMemo(() => {
    if (!countries || !view) return [];
    const mx = view.w, my = view.h;
    return countries.filter((c) => c.box[2] >= view.x - mx && c.box[0] <= view.x + view.w + mx && c.box[3] >= view.y - my && c.box[1] <= view.y + view.h + my);
  }, [countries, view]);

  // Labels: skip a label when it would overlap one already placed (current place first).
  const labelled = useMemo(() => {
    const placed: { x: number; y: number; w: number }[] = [];
    const set = new Set<string>();
    for (const p of [...pins].sort((a, b) => (a.state === 'now' ? -1 : b.state === 'now' ? 1 : 0))) {
      const s = S(project(p.at));
      const w = Math.min(150, 14 + p.label.length * 7.5);
      const r = { x: s.x - w / 2, y: s.y + p.size / 2 + 2, w };
      if (placed.some((q) => Math.abs(q.x + q.w / 2 - (r.x + r.w / 2)) < (q.w + r.w) / 2 && Math.abs(q.y - r.y) < 20)) continue;
      placed.push(r);
      set.add(p.id);
    }
    return set;
  }, [pins, view, size]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={box} className={`map${onPick ? ' map--pick' : ''}`} {...handlers}>
      {view && size.w > 0 && (
        <div ref={layer} className="map__layer">
          <svg className={`map__svg${drawn ? ' map__svg--drawn' : ''}`} width={size.w} height={size.h} aria-hidden="true">
            <g transform={`scale(${size.w / view.w} ${size.h / view.h}) translate(${-view.x} ${-view.y})`}>
              <path d={GRID} className="map__grid" vectorEffect="non-scaling-stroke" />
              <g className="map__countries">
                {visible.map((c, i) => <path key={i} d={c.d} className="map__land" vectorEffect="non-scaling-stroke" />)}
              </g>
            </g>
            {lines.map((l, i) => {
              const a = S(project(l.from)), b = S(project(l.to));
              const flight = l.modes.includes('flight');
              const { d } = curvePath(a, b, flight ? 0.2 : 0.07);
              const cls = `${flight ? ' map__line--flight' : ''}${l.done ? '' : ' map__line--planned'}`;
              const style = { strokeDashoffset: drawn ? 0 : 1, transitionDelay: `${i * DRAW_STEP_MS}ms` };
              return (
                <g key={l.id}>
                  <path d={d} pathLength={1} className={`map__casing${cls}`} style={style} />
                  <path d={d} pathLength={flight ? undefined : 1} className={`map__line${cls}`} style={style} />
                </g>
              );
            })}
          </svg>
          {lines.map((l, i) => {
            const a = S(project(l.from)), b = S(project(l.to));
            if (Math.hypot(a.x - b.x, a.y - b.y) < 70) return null; // too short for an icon
            const { mid } = curvePath(a, b, l.modes.includes('flight') ? 0.2 : 0.07);
            const mode = l.modes[0] ?? 'car';
            return (
              <button
                key={l.id}
                className={`map-mode${drawn ? ' map-mode--in' : ''}${l.done ? '' : ' map-mode--planned'}`}
                style={{ left: mid.x, top: mid.y, transitionDelay: `${i * DRAW_STEP_MS + 200}ms` }}
                aria-label="Strecke anzeigen"
                onClick={() => onLine?.(l.id)}
              >
                {l.modes.length ? <TransportIcon mode={mode} /> : <span aria-hidden="true">→</span>}
              </button>
            );
          })}
          {pins.map((p, i) => {
            const s = S(project(p.at));
            return (
              <button
                key={p.id}
                className={`map-pin map-pin--${p.state}${drawn ? ' map-pin--in' : ''}`}
                style={{ left: s.x, top: s.y, transitionDelay: `${i * DRAW_STEP_MS}ms`, ['--pin' as string]: p.color, ['--size' as string]: `${p.size}px` }}
                aria-label={p.label}
                onClick={() => onPin?.(p.id)}
              >
                <span className="map-pin__dot">{p.badge}</span>
                {labelled.has(p.id) && <span className="map-pin__label">{p.label}</span>}
              </button>
            );
          })}
          {picked && (() => {
            const s = S(project(picked));
            return <span className="map-picked" style={{ left: s.x, top: s.y }} aria-hidden="true" />;
          })()}
        </div>
      )}
      {!countries && <div className="map__loading">Karte wird geladen …</div>}
      <div className="map-ctrl">
        <button type="button" className="map-ctrl__btn" aria-label="Hineinzoomen" onClick={() => zoomButton(2)}>+</button>
        <button type="button" className="map-ctrl__btn" aria-label="Herauszoomen" onClick={() => zoomButton(0.5)}>−</button>
        <button type="button" className="map-ctrl__btn" aria-label="Alles zeigen" onClick={() => animateTo(fitted(), 600)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        {controls}
      </div>
      {children}
    </div>
  );
}
