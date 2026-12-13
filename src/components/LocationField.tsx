import { useEffect, useState } from 'react';
import { loadCities, searchCities, type City, type LatLon } from '../lib/geo';
import { MapCanvas, type MapPin } from './MapCanvas';
import { Sheet } from './Sheet';

let regionNames: Intl.DisplayNames | undefined;
export function countryName(code: string): string {
  try {
    regionNames ??= new Intl.DisplayNames(['de'], { type: 'region' });
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Position of a place: search the offline city list or tap the map. Nothing is sent anywhere. */
export function LocationField({ seed, value, onChange, context = [] }: {
  /** Text to search for initially (the place name). */
  seed: string;
  value?: LatLon;
  onChange: (at: LatLon | undefined) => void;
  /** Other pins to show on the picker map for orientation. */
  context?: MapPin[];
}) {
  const [query, setQuery] = useState(value ? '' : seed);
  const [cities, setCities] = useState<City[] | null>(null);
  const [picking, setPicking] = useState(false);
  useEffect(() => { void loadCities().then(setCities); }, []);
  useEffect(() => { if (!value) setQuery(seed); }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const hits = cities && query.trim() ? searchCities(cities, query, 5) : [];

  return (
    <div className="field">
      <span className="field__label">Position auf der Karte</span>
      {value && (
        <div className="loc-current">
          <span>📍 {value.lat.toFixed(2)}°, {value.lon.toFixed(2)}°</span>
          <button type="button" className="link" onClick={() => onChange(undefined)}>Entfernen</button>
        </div>
      )}
      <input className="input" placeholder="Stadt suchen, z. B. Chiang Mai" value={query} onChange={(e) => setQuery(e.target.value)} />
      {hits.length > 0 && (
        <div className="loc-hits">
          {hits.map((c, i) => (
            <button
              key={`${c.name}-${c.country}-${i}`}
              type="button"
              className={`loc-hit${value && Math.abs(value.lat - c.lat) < 0.01 && Math.abs(value.lon - c.lon) < 0.01 ? ' loc-hit--on' : ''}`}
              onClick={() => { onChange({ lat: c.lat, lon: c.lon }); setQuery(''); }}
            >
              <span>{c.name}</span>
              <span className="muted small">{countryName(c.country)}</span>
            </button>
          ))}
        </div>
      )}
      {cities && query.trim().length >= 2 && hits.length === 0 && <p className="hint" style={{ margin: '6px 4px 0' }}>Nicht im Verzeichnis – setze den Punkt einfach auf der Karte.</p>}
      <button type="button" className="link" style={{ marginTop: 8, textAlign: 'left' }} onClick={() => setPicking(true)}>Auf der Karte antippen …</button>
      {picking && (
        <MapPickSheet
          initial={value}
          context={context}
          onClose={() => setPicking(false)}
          onPick={(at) => { onChange(at); setPicking(false); setQuery(''); }}
        />
      )}
    </div>
  );
}

function MapPickSheet({ initial, context, onPick, onClose }: { initial?: LatLon; context: MapPin[]; onPick: (at: LatLon) => void; onClose: () => void }) {
  const [at, setAt] = useState<LatLon | undefined>(initial);
  return (
    <Sheet title="Punkt auf der Karte setzen" onClose={onClose}>
      <p className="hint" style={{ margin: '-6px 4px 10px' }}>Verschieben und zoomen mit zwei Fingern, dann auf den Ort tippen.</p>
      <div className="map-pick">
        <MapCanvas pins={context} lines={[]} picked={at} onPick={setAt} />
      </div>
      <button className="btn" style={{ marginTop: 12 }} disabled={!at} onClick={() => at && onPick(at)}>Übernehmen</button>
    </Sheet>
  );
}
