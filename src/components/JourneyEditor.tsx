import { useState } from 'react';
import { formatShortDate } from '../lib/dates';
import { timeOf } from '../lib/milestone';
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

/** Short title of a part: "Flug QR 72", "Bus 921" (not "Bus Bus 921"). */
function partTitle(s: LegSegment): string {
  const label = TRANSPORT_MODES.find((t) => t.mode === s.mode)?.label ?? '';
  const n = s.number?.trim();
  if (!n) return label;
  return n.toLowerCase().startsWith(label.split('/')[0]!.toLowerCase()) ? n : `${label} ${n}`;
}

function partWhen(s: LegSegment): string {
  const dep = s.departAt ? `${formatShortDate(s.departAt.slice(0, 10))}${timeOf(s.departAt) ? `, ${timeOf(s.departAt)}` : ''}` : '';
  const arr = timeOf(s.arriveAt);
  return [dep, arr && `an ${arr}`].filter(Boolean).join(' → ') || 'Zeiten ergänzen';
}

/**
 * A journey as a list of parts ("Etappen"): e.g. flight to Doha, flight to Bangkok.
 * Only one part is open for editing at a time, the others show a one-line summary.
 * A further part is added via "+ Zwischenstopp", which then offers the means of transport.
 */
export function JourneyEditor({ segments, onChange }: { segments: LegSegment[]; onChange: (s: LegSegment[]) => void }) {
  const [open, setOpen] = useState<number | null>(segments.length <= 1 ? 0 : null);
  const [adding, setAdding] = useState(false);
  const patch = (i: number, p: Partial<LegSegment>) => onChange(segments.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const remove = (i: number) => {
    onChange(segments.filter((_, j) => j !== i));
    setOpen(null);
  };
  const add = (mode: TransportMode) => {
    const prev = segments[segments.length - 1];
    // The next part usually starts where and when the previous one arrived.
    onChange([...segments, { mode, ...(prev?.arriveAt ? { departAt: prev.arriveAt } : {}) }]);
    setOpen(segments.length);
    setAdding(false);
  };

  return (
    <>
      {segments.map((s, i) => {
        const isLast = i === segments.length - 1;
        const many = segments.length > 1;
        if (open !== i) {
          return (
            <div key={i}>
              <button type="button" className="segment segment--closed" onClick={() => setOpen(i)} aria-expanded="false">
                <span className="segment__icon"><TransportIcon mode={s.mode} /></span>
                <span className="segment__sum">
                  <strong>{many ? `${i + 1}. ` : ''}{partTitle(s)}</strong>
                  <span>{partWhen(s)}</span>
                </span>
                <Icon name="chevron" className="chev segment__chev" />
              </button>
              {!isLast && <Stop name={s.to} onClick={() => setOpen(i + 1)} />}
            </div>
          );
        }
        return (
          <div key={i}>
            <div className="segment">
              <div className="segment__head">
                <button type="button" className="segment__no" onClick={() => setOpen(null)} aria-expanded="true">
                  {many ? `Etappe ${i + 1}` : 'Verkehrsmittel'}
                  {many && <Icon name="chevron" className="chev segment__chev segment__chev--up" />}
                </button>
                <button type="button" className="icon-btn" aria-label={`Etappe ${i + 1} entfernen`} onClick={() => remove(i)}>
                  <Icon name="trash" />
                </button>
              </div>
              {i > 0 && (
                <label className="field">
                  <span className="field__label">Umstieg in</span>
                  <input className="input" placeholder="z. B. Doha" value={segments[i - 1]!.to ?? ''} onChange={(e) => patch(i - 1, { to: e.target.value })} />
                </label>
              )}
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
            </div>
            {!isLast && <Stop name={s.to} onClick={() => setOpen(i + 1)} />}
          </div>
        );
      })}

      {segments.length === 0 || adding ? (
        <>
          <div className="segment-add__head">
            <span className="field__label" style={{ margin: 0 }}>
              {segments.length === 0 ? 'Wie reist du? (Verkehrsmittel antippen)' : 'Danach weiter mit …'}
            </span>
            {adding && <button type="button" className="link" onClick={() => setAdding(false)}>Abbrechen</button>}
          </div>
          <div className="mode-grid">
            {TRANSPORT_MODES.map(({ mode, label }) => (
              <button key={mode} type="button" className="mode-option" onClick={() => add(mode)}>
                <TransportIcon mode={mode} className="mode-option__icon" />
                {label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <button type="button" className="segment-add" onClick={() => { setAdding(true); setOpen(null); }}>
          + Zwischenstopp
        </button>
      )}
    </>
  );
}

/** Connector between two parts; opens the following part, where the stopover is entered. */
function Stop({ name, onClick }: { name?: string; onClick: () => void }) {
  return (
    <button type="button" className="segment__stop" onClick={onClick}>
      {name?.trim() ? `Umstieg in ${name.trim()}` : <span className="link">Umstieg – Ort ergänzen</span>}
    </button>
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
