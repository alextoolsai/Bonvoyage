import { useState } from 'react';
import { saveLeg, updateTrip } from '../db/repo';
import { isValidISODate } from '../lib/dates';
import type { Route } from '../lib/legs';
import type { LegSegment, TransportMode, Trip } from '../lib/types';
import { cleanSegments, JourneyEditor } from './JourneyEditor';
import { Sheet } from './Sheet';
import { TransportIcon } from './TransportIcon';

/** Edit how you travel from one place to the next. */
export function LegSheet({ route, tripId, onClose }: { route: Route; tripId: string; onClose: () => void }) {
  const [segments, setSegments] = useState<LegSegment[]>(route.leg?.segments ?? route.leg?.modes.map((mode) => ({ mode })) ?? []);
  const [date, setDate] = useState(route.date);
  const [note, setNote] = useState(route.leg?.note ?? '');
  const [showNote, setShowNote] = useState(Boolean(route.leg?.note));
  const firstDepart = segments[0]?.departAt?.slice(0, 10);

  async function save() {
    const segs = cleanSegments(segments);
    const day = firstDepart && isValidISODate(firstDepart) ? firstDepart : date;
    await saveLeg({
      id: route.leg?.id ?? crypto.randomUUID(),
      tripId,
      fromPlaceId: route.from.id,
      toPlaceId: route.to.id,
      modes: [...new Set(segs.map((s) => s.mode))],
      segments: segs,
      ...(day !== route.to.from ? { date: day } : {}),
      note: note.trim(),
    });
    onClose();
  }

  return (
    <Sheet title={`${route.from.name} → ${route.to.name}`} onClose={onClose}>
      <JourneyEditor segments={segments} onChange={setSegments} />
      {!firstDepart && (
        <label className="field" style={{ marginTop: 14 }}>
          <span className="field__label">Reisetag</span>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      )}
      {showNote ? (
        <label className="field" style={firstDepart ? { marginTop: 14 } : undefined}>
          <span className="field__label">Notiz (optional)</span>
          <input className="input" autoFocus={!note} placeholder="z. B. Abholung am Hotel" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      ) : (
        <button type="button" className="link" style={{ display: 'block', margin: '14px 4px 4px' }} onClick={() => setShowNote(true)}>+ Notiz</button>
      )}
      <button className="btn" disabled={!isValidISODate(date)} onClick={save}>Speichern</button>
    </Sheet>
  );
}

/** Outbound or return journey of the whole trip (home ↔ first/last place). */
export function TripJourneySheet({ trip, which, onClose }: { trip: Trip; which: 'outbound' | 'inbound'; onClose: () => void }) {
  const [segments, setSegments] = useState<LegSegment[]>(trip[which] ?? []);
  return (
    <Sheet title={which === 'outbound' ? 'Hinreise' : 'Rückreise'} onClose={onClose}>
      <JourneyEditor segments={segments} onChange={setSegments} />
      <button
        className="btn"
        style={{ marginTop: 14 }}
        onClick={async () => {
          await updateTrip(trip.id, { [which]: cleanSegments(segments) });
          onClose();
        }}
      >
        Speichern
      </button>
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
