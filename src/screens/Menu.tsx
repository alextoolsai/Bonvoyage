import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { deletePlace, savePlace } from '../db/repo';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { LegSheet, ModeIcons, TripJourneySheet } from '../components/LegSheet';
import { interleave, modeLabel, type Route } from '../lib/legs';
import type { TripData } from '../data/useTripData';
import { daysInclusive, formatShortDate, isValidISODate } from '../lib/dates';
import { PLACE_COLORS } from '../lib/places';
import type { Place } from '../lib/types';
import { centsToEurText, parseEurText } from '../lib/money';
import { segmentSummary, timeOf } from '../lib/milestone';
import { LocationField } from '../components/LocationField';
import { exactCity, loadCities, type LatLon } from '../lib/geo';
import type { LegSegment } from '../lib/types';

export function Menu({ data }: { data: TripData }) {
  const navigate = useNavigate();
  const { trip, places, legs, participants } = data;
  const [editRoute, setEditRoute] = useState<Route | null>(null);
  const [editPlace, setEditPlace] = useState<Place | 'new' | null>(null);
  const [journey, setJourney] = useState<'outbound' | 'inbound' | null>(null);

  return (
    <div className="page page--plain">
      <div className="topbar">
        <button className="round-btn" aria-label="Zurück" onClick={() => navigate(-1)}><Icon name="back" /></button>
        <h1>Reise</h1>
        <span />
      </div>

      <h2 className="section-title">Diese Reise</h2>
      <div className="card card--list">
        <button className="list-item" onClick={() => navigate('/reise')}>
          <span className="list-item__main">
            {trip.name}
            <span className="row__sub" style={{ display: 'block' }}>
              {formatShortDate(trip.startDate)} – {formatShortDate(trip.endDate, new Date().getFullYear())} · {daysInclusive(trip.startDate, trip.endDate)} Tage · {participants.map((p) => (p.isMe ? 'Ich' : p.name)).join(', ')}
            </span>
          </span>
          <Icon name="chevron" className="chev" />
        </button>
        <button className="list-item" onClick={() => navigate('/budgets')}>
          <span className="list-item__main">
            Budgets
            <span className="row__sub" style={{ display: 'block' }}>Gesamt, je Ort und je Kategorie</span>
          </span>
          <Icon name="chevron" className="chev" />
        </button>
      </div>

      <h2 className="section-title">
        <span>Orte und Strecken</span>
        <button className="link" style={{ fontSize: 16, padding: '6px 0' }} onClick={() => setEditPlace('new')}>+ Ort</button>
      </h2>
      <div className="card card--list">
        <JourneyRow label="Hinreise" segments={trip.outbound} onClick={() => setJourney('outbound')} />
        {places.length === 0 && <p className="empty">Noch keine Orte. Orte helfen dir, Kosten pro Station zu vergleichen.</p>}
        {interleave(places, legs).map((item) => {
          if (item.kind === 'route') {
            const r = item.route;
            const modes = r.leg?.modes ?? [];
            return (
              <button key={r.key} className="leg-row" onClick={() => setEditRoute(r)}>
                <span aria-hidden="true">↓</span>
                {modes.length > 0 ? (
                  <>
                    <ModeIcons modes={modes} />
                    <span className="list-item__main">
                      {modes.map(modeLabel).join(' + ')} · {formatShortDate(r.date)}
                      {timeOf(r.leg?.segments?.[0]?.departAt) ? `, ${timeOf(r.leg?.segments?.[0]?.departAt)}` : ''}
                      {r.leg?.segments && segmentSummary(r.leg.segments) && <span className="row__sub" style={{ display: 'block' }}>{segmentSummary(r.leg.segments)}</span>}
                    </span>
                  </>
                ) : (
                  <span className="list-item__main link">Wie reist du weiter?</span>
                )}
              </button>
            );
          }
          const p = item.place;
          return (
            <button key={p.id} className="list-item" onClick={() => setEditPlace(p)}>
              <span className="dot" style={{ background: p.color }} />
              <span className="list-item__main">{p.name}</span>
              <span className="list-item__value">{formatShortDate(p.from)} – {formatShortDate(p.to)}</span>
              <Icon name="chevron" className="chev" />
            </button>
          );
        })}
        <JourneyRow label="Rückreise" segments={trip.inbound} onClick={() => setJourney('inbound')} />
      </div>

      {journey && <TripJourneySheet trip={trip} which={journey} onClose={() => setJourney(null)} />}
      {editRoute && <LegSheet route={editRoute} tripId={trip.id} onClose={() => setEditRoute(null)} />}
      {editPlace && (
        <PlaceSheet
          place={editPlace === 'new' ? undefined : editPlace}
          data={data}
          onClose={() => setEditPlace(null)}
        />
      )}
    </div>
  );
}

export function PlaceSheet({ place, data, onClose }: { place?: Place; data: TripData; onClose: () => void }) {
  const { trip, places } = data;
  const last = places[places.length - 1];
  const [name, setName] = useState(place?.name ?? '');
  const [from, setFrom] = useState(place?.from ?? last?.to ?? trip.startDate);
  const [to, setTo] = useState(place?.to ?? trip.endDate);
  const [budget, setBudget] = useState(centsToEurText(place?.budget));
  const [at, setAt] = useState<LatLon | undefined>(place?.lat !== undefined && place.lon !== undefined ? { lat: place.lat, lon: place.lon } : undefined);
  const [error, setError] = useState('');

  async function save() {
    if (!name.trim()) return setError('Bitte einen Namen eingeben.');
    if (!isValidISODate(from) || !isValidISODate(to) || to < from) return setError('Bitte gültige Daten wählen (bis ≥ von).');
    const budgetCents = parseEurText(budget);
    if (Number.isNaN(budgetCents)) return setError('Budget bitte als Betrag in Euro angeben.');
    await savePlace({
      id: place?.id ?? crypto.randomUUID(),
      tripId: trip.id,
      name: name.trim(),
      from,
      to,
      color: place?.color ?? PLACE_COLORS[places.length % PLACE_COLORS.length]!,
      ...(budgetCents > 0 ? { budget: budgetCents } : {}),
      ...(at ? { lat: at.lat, lon: at.lon } : place?.lat === undefined ? await autoPosition(name.trim()) : {}),
    });
    onClose();
  }

  return (
    <Sheet title={place ? 'Ort bearbeiten' : 'Neuer Ort'} onClose={onClose}>
      <label className="field">
        <span className="field__label">Name</span>
        <input className="input" placeholder="z. B. Bangkok" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="field-row">
        <label className="field">
          <span className="field__label">Von</span>
          <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field">
          <span className="field__label">Bis</span>
          <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <LocationField
        seed={name}
        value={at}
        onChange={setAt}
        context={[...places].sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to)).flatMap((p, i) =>
          p.id !== place?.id && p.lat !== undefined && p.lon !== undefined
            ? [{ id: p.id, at: { lat: p.lat, lon: p.lon }, color: p.color, badge: String(i + 1), label: p.name, state: 'past' as const, size: 20 }]
            : [])}
      />
      <label className="field">
        <span className="field__label">Budget für diesen Ort in € (optional, dein Anteil)</span>
        <input className="input" inputMode="decimal" placeholder="z. B. 600" value={budget} onChange={(e) => setBudget(e.target.value)} />
      </label>
      <p className="hint">Reisetage dürfen sich überschneiden: Am Reisetag zählen Ausgaben zum Ort, an dem du ankommst.</p>
      {error && <p className="error">{error}</p>}
      <button className="btn" onClick={save}>Speichern</button>
      {place && (
        <button
          className="btn btn--danger"
          onClick={async () => {
            if (window.confirm(`Ort „${place.name}“ löschen? Ausgaben bleiben erhalten.`)) {
              await deletePlace(place.id);
              onClose();
            }
          }}
        >
          Ort löschen
        </button>
      )}
    </Sheet>
  );
}

function JourneyRow({ label, segments, onClick }: { label: string; segments?: LegSegment[]; onClick: () => void }) {
  const first = segments?.[0]?.departAt;
  const when = first ? `${formatShortDate(first.slice(0, 10))}${timeOf(first) ? `, ${timeOf(first)}` : ''}` : '';
  return (
    <button className="leg-row" onClick={onClick}>
      <span aria-hidden="true">{label === 'Hinreise' ? '↘' : '↗'}</span>
      {segments?.length ? (
        <>
          <ModeIcons modes={[...new Set(segments.map((x) => x.mode))]} />
          <span className="list-item__main">{label}{when ? ` · ${when}` : ''}{segmentSummary(segments) ? ` · ${segmentSummary(segments)}` : ''}</span>
        </>
      ) : (
        <span className="list-item__main link">{label} angeben</span>
      )}
    </button>
  );
}

/** Without a chosen position: use the city list if the name matches a city exactly. */
async function autoPosition(name: string): Promise<{ lat?: number; lon?: number }> {
  const hit = exactCity(await loadCities(), name);
  return hit ? { lat: hit.lat, lon: hit.lon } : {};
}
