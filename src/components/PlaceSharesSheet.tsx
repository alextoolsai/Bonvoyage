import { useState } from 'react';
import { Sheet } from './Sheet';
import type { Place, PlaceShare } from '../lib/types';

/** Spread one expense over several places with free percentages (must add up to 100 %). */
export function PlaceSharesSheet({ places, initial, onSave, onClose }: {
  places: Place[];
  initial: PlaceShare[];
  onSave: (shares: PlaceShare[]) => void;
  onClose: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(places.map((p) => [p.id, String(initial.find((s) => s.placeId === p.id)?.pct ?? '').replace('.', ',')])),
  );
  const [error, setError] = useState('');
  const num = (t: string | undefined) => (t?.trim() ? Number(t.trim().replace(',', '.')) : 0);
  const sum = places.reduce((a, p) => a + (Number.isFinite(num(values[p.id])) ? num(values[p.id]) : 0), 0);

  function save() {
    const shares = places.map((p) => ({ placeId: p.id, pct: num(values[p.id]) })).filter((s) => s.pct !== 0);
    if (shares.some((s) => !Number.isFinite(s.pct) || s.pct < 0)) return setError('Bitte nur Zahlen eingeben.');
    if (shares.length === 0) return setError('Bitte mindestens einem Ort einen Anteil geben.');
    if (Math.abs(sum - 100) > 0.001) return setError(`Die Anteile ergeben ${String(Math.round(sum * 100) / 100).replace('.', ',')} % statt 100 %.`);
    onSave(shares);
  }

  return (
    <Sheet title="Auf mehrere Orte verteilen" onClose={onClose}>
      <div className="card card--list">
        {places.map((p) => (
          <div key={p.id} className="list-item split-row">
            <span className="dot" style={{ background: p.color }} />
            <span className="list-item__main">{p.name}</span>
            <span className="split-row__input">
              <input
                className="input"
                inputMode="decimal"
                placeholder="0"
                value={values[p.id] ?? ''}
                aria-label={`Anteil ${p.name} in Prozent`}
                onChange={(e) => { setValues({ ...values, [p.id]: e.target.value }); setError(''); }}
              />
              <span>%</span>
            </span>
          </div>
        ))}
      </div>
      <p className={`hint${Math.abs(sum - 100) > 0.001 ? ' hint--warn' : ''}`} style={{ margin: '8px 4px 0' }}>
        Summe {String(Math.round(sum * 100) / 100).replace('.', ',')} % von 100 %
      </p>
      {error && <p className="error" style={{ marginTop: 10 }}>{error}</p>}
      <button className="btn" style={{ marginTop: 14 }} onClick={save}>Übernehmen</button>
    </Sheet>
  );
}
