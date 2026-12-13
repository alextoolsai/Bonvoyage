import { project } from './geo';

export interface CountryShape {
  name: string;
  /** SVG path in projected world units (see geo.project). */
  d: string;
  /** Bounding box in world units, to skip shapes outside the view. */
  box: [number, number, number, number];
}

type Ring = [number, number][];

function ringPath(ring: Ring, box: number[]): string {
  let d = '';
  let prevLon: number | undefined;
  for (let i = 0; i < ring.length; i++) {
    const [lon, lat] = ring[i]!;
    const p = project({ lat, lon });
    // Start a new sub-path where a ring jumps across the date line, so no line crosses the map.
    const jump = prevLon !== undefined && Math.abs(lon - prevLon) > 180;
    d += `${i === 0 || jump ? 'M' : 'L'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
    prevLon = lon;
    box[0] = Math.min(box[0]!, p.x); box[1] = Math.min(box[1]!, p.y);
    box[2] = Math.max(box[2]!, p.x); box[3] = Math.max(box[3]!, p.y);
  }
  return d + 'Z';
}

let shapes: Promise<CountryShape[]> | undefined;

/** Country outlines (Natural Earth 1:50m via world-atlas), loaded on first use. */
export function loadCountries(): Promise<CountryShape[]> {
  shapes ??= Promise.all([import('world-atlas/countries-50m.json'), import('topojson-client')]).then(([atlas, topo]) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = (atlas as any).default ?? atlas;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fc = topo.feature(data, data.objects.countries) as any;
    const out: CountryShape[] = [];
    for (const f of fc.features) {
      const g = f.geometry;
      if (!g) continue;
      const polys: Ring[][] = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      const d = polys.map((poly) => poly.map((ring) => ringPath(ring, box)).join('')).join('');
      out.push({ name: f.properties?.name ?? '', d, box: box as CountryShape['box'] });
    }
    return out;
  });
  return shapes;
}
