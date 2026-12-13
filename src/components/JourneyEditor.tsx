import { TRANSPORT_MODES } from '../lib/legs';
import type { LegSegment, TransportMode } from '../lib/types';
import { Icon } from './Icon';
import { TransportIcon } from './TransportIcon';

const NUMBER_HINT: Record<TransportMode, string> = {
  flight: 'z. B. TG 921',
  train: 'z. B. Zug 7',
  bus: 'z. B. Bus 123 oder Anbieter',
  car: 'z. B. Grab, Fahrer',
  ferry: 'z. B. Speedboat 10 Uhr',
  scooter: 'z. B. Verleih',
};

/**
 * A journey as a list of parts ("Etappen"): e.g. flight to Doha, flight to Bangkok.
 * Every part has its own means of transport; all but the last one end at a stopover.
 */
export function JourneyEditor({ segments, onChange }: { segments: LegSegment[]; onChange: (s: LegSegment[]) => void }) {
  const patch = (i: number, p: Partial<LegSegment>) => onChange(segments.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const remove = (i: number) => onChange(segments.filter((_, j) => j !== i));
  const add = (mode: TransportMode) => {
    const prev = segments[segments.length - 1];
    // The next part usually starts where and when the previous one arrived.
    onChange([...segments, { mode, ...(prev?.arriveAt ? { departAt: prev.arriveAt } : {}) }]);
  };

  return (
    <>
      {segments.map((s, i) => {
        const isLast = i === segments.length - 1;
        return (
          <div key={i} className="segment">
            <div className="segment__head">
              <span className="segment__no">{segments.length > 1 ? `Etappe ${i + 1}` : 'Verkehrsmittel'}</span>
              <button type="button" className="icon-btn" aria-label={`Etappe ${i + 1} entfernen`} onClick={() => remove(i)}>
                <Icon name="trash" />
              </button>
            </div>
            <div className="mode-row" role="group" aria-label="Verkehrsmittel">
              {TRANSPORT_MODES.map(({ mode, label }) => (
                <button key={mode} type="button" className="mode-chip" aria-pressed={s.mode === mode} aria-label={label} title={label} onClick={() => patch(i, { mode })}>
                  <TransportIcon mode={mode} />
                </button>
              ))}
            </div>
            <label className="field">
              <span className="field__label">{TRANSPORT_MODES.find((t) => t.mode === s.mode)?.label} – Nummer / Anbieter</span>
              <input className="input" placeholder={NUMBER_HINT[s.mode]} value={s.number ?? ''} onChange={(e) => patch(i, { number: e.target.value })} />
            </label>
            <div className="segment__times">
              <label className="field">
                <span className="field__label">Abfahrt</span>
                <input className="input" type="datetime-local" value={s.departAt ?? ''} onChange={(e) => patch(i, { departAt: e.target.value })} />
              </label>
              <label className="field">
                <span className="field__label">Ankunft geplant</span>
                <input className="input" type="datetime-local" value={s.arriveAt ?? ''} onChange={(e) => patch(i, { arriveAt: e.target.value })} />
              </label>
            </div>
            {!isLast && (
              <label className="field">
                <span className="field__label">Zwischenstopp in</span>
                <input className="input" placeholder="z. B. Doha" value={s.to ?? ''} onChange={(e) => patch(i, { to: e.target.value })} />
              </label>
            )}
          </div>
        );
      })}

      <span className="field__label" style={{ display: 'block', marginTop: segments.length ? 14 : 0 }}>
        {segments.length === 0 ? 'Wie reist du? (Verkehrsmittel antippen)' : '+ Zwischenstopp mit weiterem Verkehrsmittel'}
      </span>
      <div className="mode-grid">
        {TRANSPORT_MODES.map(({ mode, label }) => (
          <button key={mode} type="button" className="mode-option" onClick={() => add(mode)}>
            <TransportIcon mode={mode} className="mode-option__icon" />
            {label}
          </button>
        ))}
      </div>
    </>
  );
}

/** Drop empty fields before saving; the last part has no stopover. */
export function cleanSegments(segments: LegSegment[]): LegSegment[] {
  return segments.map((s, i) => ({
    mode: s.mode,
    ...(s.number?.trim() ? { number: s.number.trim() } : {}),
    ...(s.departAt ? { departAt: s.departAt } : {}),
    ...(s.arriveAt ? { arriveAt: s.arriveAt } : {}),
    ...(i < segments.length - 1 && s.to?.trim() ? { to: s.to.trim() } : {}),
  }));
}
