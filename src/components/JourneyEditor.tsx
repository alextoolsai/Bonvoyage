import { TRANSPORT_MODES } from '../lib/legs';
import type { LegSegment, TransportMode } from '../lib/types';
import { TransportIcon } from './TransportIcon';

const NUMBER_HINT: Record<TransportMode, string> = {
  flight: 'z. B. TG 921',
  train: 'z. B. Zug 7',
  bus: 'z. B. Bus 123 oder Anbieter',
  car: 'z. B. Grab, Fahrer',
  ferry: 'z. B. Speedboat 10 Uhr',
  scooter: 'z. B. Verleih',
};

/** Pick means of transport (in travel order) and optionally add number, departure and arrival for each. */
export function JourneyEditor({ segments, onChange }: { segments: LegSegment[]; onChange: (s: LegSegment[]) => void }) {
  const has = (m: TransportMode) => segments.some((s) => s.mode === m);
  const toggle = (m: TransportMode) => onChange(has(m) ? segments.filter((s) => s.mode !== m) : [...segments, { mode: m }]);
  const patch = (i: number, p: Partial<LegSegment>) => onChange(segments.map((s, j) => (j === i ? { ...s, ...p } : s)));

  return (
    <>
      <span className="field__label">Verkehrsmittel (mehrere möglich, in Reihenfolge antippen)</span>
      <div className="mode-grid">
        {TRANSPORT_MODES.map(({ mode, label }) => (
          <button key={mode} type="button" className="mode-option" aria-pressed={has(mode)} onClick={() => toggle(mode)}>
            <TransportIcon mode={mode} className="mode-option__icon" />
            {label}
          </button>
        ))}
      </div>
      {segments.map((s, i) => (
        <div key={s.mode} className="segment">
          <div className="segment__head">
            <TransportIcon mode={s.mode} />
            {segments.length > 1 && <span className="muted small">{i + 1}.</span>}
            {TRANSPORT_MODES.find((t) => t.mode === s.mode)?.label}
          </div>
          <label className="field">
            <span className="field__label">Nummer / Anbieter</span>
            <input className="input" placeholder={NUMBER_HINT[s.mode]} value={s.number ?? ''} onChange={(e) => patch(i, { number: e.target.value })} />
          </label>
          <div className="field-row">
            <label className="field">
              <span className="field__label">Abfahrt</span>
              <input className="input" type="datetime-local" value={s.departAt ?? ''} onChange={(e) => patch(i, { departAt: e.target.value })} />
            </label>
            <label className="field">
              <span className="field__label">Ankunft geplant</span>
              <input className="input" type="datetime-local" value={s.arriveAt ?? ''} onChange={(e) => patch(i, { arriveAt: e.target.value })} />
            </label>
          </div>
        </div>
      ))}
    </>
  );
}

/** Drop empty fields before saving. */
export function cleanSegments(segments: LegSegment[]): LegSegment[] {
  return segments.map((s) => ({
    mode: s.mode,
    ...(s.number?.trim() ? { number: s.number.trim() } : {}),
    ...(s.departAt ? { departAt: s.departAt } : {}),
    ...(s.arriveAt ? { arriveAt: s.arriveAt } : {}),
  }));
}
