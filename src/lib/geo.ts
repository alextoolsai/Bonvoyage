/** Small geo helpers for the trip map: Web-Mercator projection, fitting a view, curved route paths, city search. */

export interface LatLon {
  lat: number;
  lon: number;
}

export interface Pt {
  x: number;
  y: number;
}

const DEG = Math.PI / 180;
const MAX_LAT = 85;

/** Mercator in "world units": x = lon in degrees, y grows southwards, same scale as x. */
export function project({ lat, lon }: LatLon): Pt {
  const φ = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * DEG;
  return { x: lon, y: -Math.log(Math.tan(Math.PI / 4 + φ / 2)) / DEG };
}

export interface View {
  /** World-unit box shown in the viewport. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * View that shows all points with some padding, in the aspect ratio of the viewport.
 * A minimum span keeps a single place (or two close ones) from being zoomed in absurdly.
 */
export function fitView(points: LatLon[], aspect: number, pad = 0.18, minSpan = 6): View {
  if (points.length === 0) return { x: -180, y: -100, w: 360, h: 360 / aspect };
  const ps = points.map(project);
  let minX = Math.min(...ps.map((p) => p.x)), maxX = Math.max(...ps.map((p) => p.x));
  let minY = Math.min(...ps.map((p) => p.y)), maxY = Math.max(...ps.map((p) => p.y));
  let w = Math.max(maxX - minX, minSpan), h = Math.max(maxY - minY, minSpan / aspect);
  w *= 1 + 2 * pad;
  h *= 1 + 2 * pad;
  if (w / h > aspect) h = w / aspect;
  else w = h * aspect;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  minX = cx - w / 2;
  minY = cy - h / 2;
  return { x: minX, y: minY, w, h };
}

/**
 * Quadratic curve between two projected points, bent to the left of the direction of travel.
 * `bend` is the control-point offset relative to the distance (flights arc more than buses).
 */
export function curvePath(a: Pt, b: Pt, bend: number): { d: string; mid: Pt } {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return { d: `M${a.x} ${a.y}`, mid: a };
  const nx = -dy / len, ny = dx / len;
  const c = { x: (a.x + b.x) / 2 + nx * len * bend, y: (a.y + b.y) / 2 + ny * len * bend };
  // Point on the curve at t = 0.5
  const mid = { x: 0.25 * a.x + 0.5 * c.x + 0.25 * b.x, y: 0.25 * a.y + 0.5 * c.y + 0.25 * b.y };
  return { d: `M${a.x} ${a.y}Q${c.x} ${c.y} ${b.x} ${b.y}`, mid };
}

/** Great-circle distance in km. */
export function distanceKm(a: LatLon, b: LatLon): number {
  const dφ = (b.lat - a.lat) * DEG, dλ = (b.lon - a.lon) * DEG;
  const h = Math.sin(dφ / 2) ** 2 + Math.cos(a.lat * DEG) * Math.cos(b.lat * DEG) * Math.sin(dλ / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface City extends LatLon {
  name: string;
  /** Other spelling to search by. */
  alt?: string;
  country: string;
  /** Population in thousands. */
  pop: number;
}

/** Parses the compact list "Name;Alt|CC|lat|lon|popK" (one city per line, largest first). */
export function parseCities(text: string): City[] {
  const out: City[] = [];
  for (const line of text.split('\n')) {
    if (!line) continue;
    const [names, country, lat, lon, pop] = line.split('|');
    const [name, alt] = names!.split(';');
    out.push({ name: name!, ...(alt ? { alt } : {}), country: country!, lat: Number(lat), lon: Number(lon), pop: Number(pop) });
  }
  return out;
}

/** Lower case without accents: "München" → "munchen", "Phúc" → "phuc". */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').toLowerCase().trim();
}

/** German exonyms of popular destinations → name in the list. */
const GERMAN: Record<string, string> = {
  munchen: 'Munich', koln: 'Cologne', nurnberg: 'Nuremberg', wien: 'Vienna', rom: 'Rome', mailand: 'Milan', venedig: 'Venice',
  neapel: 'Naples', florenz: 'Florence', turin: 'Turin', genua: 'Genoa', prag: 'Prague', warschau: 'Warsaw', krakau: 'Krakow',
  moskau: 'Moscow', 'sankt petersburg': 'Saint Petersburg', kiew: 'Kyiv', lissabon: 'Lisbon', brussel: 'Brussels', kopenhagen: 'Copenhagen',
  athen: 'Athens', genf: 'Geneva', nizza: 'Nice', belgrad: 'Belgrade', bukarest: 'Bucharest', sofia: 'Sofia', peking: 'Beijing',
  kairo: 'Cairo', tokio: 'Tokyo', 'mexiko-stadt': 'Mexico City', 'neu-delhi': 'New Delhi', kapstadt: 'Cape Town', jerusalem: 'Jerusalem',
  sevilla: 'Sevilla', saragossa: 'Zaragoza', 'den haag': 'The Hague', antwerpen: 'Antwerpen', luttich: 'Liege', bozen: 'Bolzano',
  meran: 'Merano', triest: 'Trieste', pressburg: 'Bratislava', laibach: 'Ljubljana', agram: 'Zagreb', danzig: 'Gdansk', breslau: 'Wroclaw',
  'ho-chi-minh-stadt': 'Ho Chi Minh City', 'saigon': 'Ho Chi Minh City', hanoi: 'Hanoi', singapur: 'Singapore', 'kuala lumpur': 'Kuala Lumpur',
  havanna: 'Havana', 'new york': 'New York City', bangkok: 'Bangkok', 'phnom penh': 'Phnom Penh', teheran: 'Tehran', damaskus: 'Damascus',
  'kathmandu': 'Kathmandu', delhi: 'Delhi', bombay: 'Mumbai', kalkutta: 'Kolkata', madras: 'Chennai', marrakesch: 'Marrakesh',
};

/** Best matches for a typed name: exact (or German) name first, then prefix, then contains; bigger cities first. */
export function searchCities(cities: City[], query: string, limit = 6): City[] {
  const q = fold(query);
  if (q.length < 2) return [];
  const target = GERMAN[q] ? fold(GERMAN[q]) : q;
  const scored: { c: City; s: number }[] = [];
  for (const c of cities) {
    const n = fold(c.name), a = c.alt ? fold(c.alt) : '';
    let s = 0;
    if (n === target || a === target) s = 3;
    else if (n.startsWith(target) || a.startsWith(target)) s = 2;
    else if (target.length >= 3 && (n.includes(target) || a.includes(target))) s = 1;
    if (s) scored.push({ c, s });
  }
  // The list is sorted by population, so a stable sort by score keeps big cities first.
  return scored.sort((x, y) => y.s - x.s).slice(0, limit).map((x) => x.c);
}

/** City for a place name if there is an exact match (used to place pins automatically). */
export function exactCity(cities: City[], name: string): City | undefined {
  const hit = searchCities(cities, name, 1)[0];
  if (!hit) return undefined;
  const q = fold(name);
  const t = GERMAN[q] ? fold(GERMAN[q]) : q;
  return fold(hit.name) === t || (hit.alt && fold(hit.alt) === t) ? hit : undefined;
}

let citiesPromise: Promise<City[]> | undefined;
/** Loads the bundled city list on first use (separate file, cached offline by the service worker). */
export function loadCities(): Promise<City[]> {
  citiesPromise ??= import('../data/cities.txt?raw').then((m) => parseCities(m.default));
  return citiesPromise;
}

/** Inverse of `project`. */
export function unproject({ x, y }: Pt): LatLon {
  return { lon: x, lat: (2 * Math.atan(Math.exp(-y * DEG)) - Math.PI / 2) / DEG };
}
