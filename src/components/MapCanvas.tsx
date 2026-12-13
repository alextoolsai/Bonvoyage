import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { curvePath, fitView, project, unproject, type LatLon, type Pt, type View } from '../lib/geo';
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

const MIN_W = 0.4, MAX_W = 400;
const DRAW_STEP_MS = 260;

/**
 * Own vector map (no map service): country outlines from Natural Earth, pins and curved routes on top.
 * Drag to pan, pinch or wheel to zoom. In pick mode a tap returns the tapped position.
 */
export function MapCanvas({
  pins, lines, onPin, onLine, onPick, picked, fitKey, focus, children,
}: {
  /** Points to fit the view to (default: all pins). */
  focus?: LatLon[];
  pins: MapPin[];
  lines: MapLine[];
  onPin?: (id: string) => void;
  onLine?: (id: string) => void;
  onPick?: (at: LatLon) => void;
  picked?: LatLon;
  /** Change it to re-fit the view to all pins. */
  fitKey?: string | number;
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View | null>(null);
  const [countries, setCountries] = useState<CountryShape[] | null>(null);
  const [drawn, setDrawn] = useState(false);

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
  // Fit once the size is known, and whenever fitKey changes.
  useEffect(() => {
    if (!size.w || !size.h) return;
    setView(fitView(points, size.w / size.h, 0.22, points.length > 1 ? 4 : 30));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w > 0 && size.h > 0, fitKey]);
  useEffect(() => {
    if (!view || !countries) return;
    const t = setTimeout(() => setDrawn(true), 80);
    return () => clearTimeout(t);
  }, [view !== null, countries !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- gestures ----
  const pointers = useRef(new Map<number, Pt>());
  const moved = useRef(0);
  const last = useRef<{ mid: Pt; dist: number } | null>(null);
  const toWorld = (sx: number, sy: number, v: View): Pt => ({ x: v.x + (sx / size.w) * v.w, y: v.y + (sy / size.h) * v.h });
  const zoomAt = (v: View, sx: number, sy: number, factor: number): View => {
    const w = Math.min(MAX_W, Math.max(MIN_W, v.w / factor));
    const f = w / v.w;
    const c = toWorld(sx, sy, v);
    return { x: c.x - (c.x - v.x) * f, y: c.y - (c.y - v.y) * f, w, h: v.h * f };
  };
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

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      pointers.current.set(e.pointerId, local(e));
      if (pointers.current.size === 1) moved.current = 0;
      last.current = gestureState();
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!pointers.current.has(e.pointerId) || !view) return;
      pointers.current.set(e.pointerId, local(e));
      const now = gestureState();
      const prev = last.current ?? now;
      let v = view;
      const dx = now.mid.x - prev.mid.x, dy = now.mid.y - prev.mid.y;
      moved.current += Math.abs(dx) + Math.abs(dy);
      if (moved.current > 6 && !(e.target as Element).hasPointerCapture?.(e.pointerId)) box.current?.setPointerCapture(e.pointerId);
      v = { ...v, x: v.x - (dx / size.w) * v.w, y: v.y - (dy / size.h) * v.h };
      if (now.dist && prev.dist) {
        v = zoomAt(v, now.mid.x, now.mid.y, now.dist / prev.dist);
        moved.current += 10;
      }
      last.current = now;
      setView(v);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const wasTap = pointers.current.size === 1 && moved.current < 6;
      pointers.current.delete(e.pointerId);
      last.current = pointers.current.size ? gestureState() : null;
      if (wasTap && onPick && view && (e.target as Element).closest('.map-pin, .map-mode') === null) {
        const p = local(e);
        onPick(unproject(toWorld(p.x, p.y, view)));
      }
    },
    onPointerCancel: (e: React.PointerEvent) => {
      pointers.current.delete(e.pointerId);
      last.current = null;
    },
    onWheel: (e: React.WheelEvent) => {
      if (!view) return;
      const p = local(e);
      setView(zoomAt(view, p.x, p.y, Math.exp(-e.deltaY * 0.0015)));
    },
    // A drag must not count as a tap on a pin or route.
    onClickCapture: (e: React.MouseEvent) => {
      if (moved.current >= 6) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
  };

  const S = (p: Pt): Pt => (view ? { x: ((p.x - view.x) / view.w) * size.w, y: ((p.y - view.y) / view.h) * size.h } : p);
  const visible = useMemo(() => {
    if (!countries || !view) return [];
    const m = view.w * 0.1;
    return countries.filter((c) => c.box[2] >= view.x - m && c.box[0] <= view.x + view.w + m && c.box[3] >= view.y - m && c.box[1] <= view.y + view.h + m);
  }, [countries, view]);

  // Labels: skip a label when it would overlap one already placed (pins keep their order of importance).
  const labelled = useMemo(() => {
    const placed: { x: number; y: number; w: number }[] = [];
    const set = new Set<string>();
    for (const p of [...pins].sort((a, b) => (a.state === 'now' ? -1 : b.state === 'now' ? 1 : 0))) {
      const s = S(project(p.at));
      const w = Math.min(140, 8 + p.label.length * 7.5);
      const r = { x: s.x - w / 2, y: s.y + p.size / 2 + 2, w };
      if (placed.some((q) => Math.abs(q.x + q.w / 2 - (r.x + r.w / 2)) < (q.w + r.w) / 2 && Math.abs(q.y - r.y) < 18)) continue;
      placed.push(r);
      set.add(p.id);
    }
    return set;
  }, [pins, view, size]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={box} className={`map${onPick ? ' map--pick' : ''}`} {...handlers}>
      {view && size.w > 0 && (
        <>
          <svg className={`map__svg${drawn ? " map__svg--drawn" : ""}`} width={size.w} height={size.h} aria-hidden="true">
            <rect width={size.w} height={size.h} className="map__sea" />
            <g transform={`scale(${size.w / view.w} ${size.h / view.h}) translate(${-view.x} ${-view.y})`}>
              {visible.map((c, i) => <path key={i} d={c.d} className="map__land" vectorEffect="non-scaling-stroke" />)}
            </g>
            {lines.map((l, i) => {
              const a = S(project(l.from)), b = S(project(l.to));
              const flight = l.modes.includes('flight');
              const { d } = curvePath(a, b, flight ? 0.2 : 0.07);
              return (
                <path
                  key={l.id}
                  d={d}
                  pathLength={flight ? undefined : 1}
                  className={`map__line${flight ? ' map__line--flight' : ''}${l.done ? '' : ' map__line--planned'}`}
                  style={{ strokeDashoffset: drawn ? 0 : 1, transitionDelay: `${i * DRAW_STEP_MS}ms` }}
                />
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
                className={`map-mode${drawn ? ' map-mode--in' : ''}`}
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
        </>
      )}
      {!countries && <div className="map__loading">Karte wird geladen …</div>}
      {children}
    </div>
  );
}
