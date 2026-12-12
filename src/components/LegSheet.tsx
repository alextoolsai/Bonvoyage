import { useState } from 'react';
import { saveLeg } from '../db/repo';
import { isValidISODate } from '../lib/dates';
import { TRANSPORT_MODES, type Route } from '../lib/legs';
import type { TransportMode } from '../lib/types';
import { Sheet } from './Sheet';
import { TransportIcon } from './TransportIcon';

/** Edit how you travel from one place to the next. */
export function LegSheet({ route, tripId, onClose }: { route: Route; tripId: string; onClose: () => void }) {
  const [modes, setModes] = useState<TransportMode[]>(route.leg?.modes ?? []);
  const [date, setDate] = useState(route.date);
  const [note, setNote] = useState(route.leg?.note ?? '');

  const toggle = (m: TransportMode) => setModes((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]));

  async function save() {
    await saveLeg({
      id: route.leg?.id ?? crypto.randomUUID(),
      tripId,
      fromPlaceId: route.from.id,
      toPlaceId: route.to.id,
      // keep the canonical order of the picker
      modes: TRANSPORT_MODES.map((t) => t.mode).filter((m) => modes.includes(m)),
      ...(date !== route.to.from ? { date } : {}),
      note: note.trim(),
    });
    onClose();
  }

  return (
    <Sheet title={`${route.from.name} → ${route.to.name}`} onClose={onClose}>
      <span className="field__label">Verkehrsmittel (mehrere möglich)</span>
      <div className="mode-grid">
        {TRANSPORT_MODES.map(({ mode, label }) => (
          <button key={mode} className="mode-option" aria-pressed={modes.includes(mode)} onClick={() => toggle(mode)}>
            <TransportIcon mode={mode} className="mode-option__icon" />
            {label}
          </button>
        ))}
      </div>
      <label className="field" style={{ marginTop: 14 }}>
        <span className="field__label">Reisetag</span>
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <label className="field">
        <span className="field__label">Notiz (optional)</span>
        <input className="input" placeholder="z. B. Flug FD 3032, Abfahrt 8:30" value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <button className="btn" disabled={!isValidISODate(date)} onClick={save}>Speichern</button>
    </Sheet>
  );
}

/** Tiny row of pictograms, e.g. for the overview connector and day headers. */
export function ModeIcons({ modes, className = 'mode-mini' }: { modes: TransportMode[]; className?: string }) {
  return (
    <span className={className}>
      {modes.map((m) => <TransportIcon key={m} mode={m} />)}
    </span>
  );
}
