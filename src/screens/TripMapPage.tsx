import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { savePlace, SETTING_HOME } from '../db/repo';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { MapCanvas, type MapLine, type MapPin } from '../components/MapCanvas';
import { LegSheet, TripJourneySheet } from '../components/LegSheet';
import { HomeSheet } from '../components/HomeSheet';
import { TransportIcon } from '../components/TransportIcon';
import { PlaceSheet } from './Menu';
import type { TripData } from '../data/useTripData';
import { placeStats } from '../lib/budget';
import { daysInclusive, formatShortDate, todayISO } from '../lib/dates';
import { shortCategoryName } from '../lib/derive';
import { distanceKm, exactCity, loadCities, type LatLon } from '../lib/geo';
import { modeLabel, type Route } from '../lib/legs';
import { placeExpenses, routeExpenses, topCategories } from '../lib/mapStats';
import { timeOf } from '../lib/milestone';
import { formatEurWhole } from '../lib/money';
import { placeForDate } from '../lib/places';
import type { HomePlace, LegSegment, Place, TransportMode } from '../lib/types';

type Selection = { kind: 'place'; id: string } | { kind: 'route'; key: string } | { kind: 'out' } | { kind: 'in' } | { kind: 'home' } | null;

const at = (p: Place): LatLon | undefined => (p.lat !== undefined && p.lon !== undefined ? { lat: p.lat, lon: p.lon } : undefined);
const nf = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

/** Map of the whole trip: places as numbered pins, journeys as curved lines; tap for details. */
export function TripMapPage({ data }: { data: TripData }) {
  const navigate = useNavigate();
  const { trip, places, routes } = data;
  const today = todayISO();
  const home = useLiveQuery(() => db.settings.get(SETTING_HOME), [])?.value as HomePlace | null | undefined;
  const [sel, setSel] = useState<Selection>(null);
  const [showAll, setShowAll] = useState(false);
  const [editPlace, setEditPlace] = useState<Place | null>(null);
  const [editRoute, setEditRoute] = useState<Route | null>(null);
  const [editJourney, setEditJourney] = useState<'outbound' | 'inbound' | null>(null);
  const [editHome, setEditHome] = useState(false);

  // Places without a position get one automatically if their name is a known city.
  useEffect(() => {
    const missing = places.filter((p) => !at(p));
    if (!missing.length) return;
    void loadCities().then(async (cities) => {
      for (const p of missing) {
        const hit = exactCity(cities, p.name);
        if (hit) await savePlace({ ...p, lat: hit.lat, lon: hit.lon });
      }
    });
  }, [places]);

  const sorted = useMemo(() => [...places].sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to)), [places]);
  const current = placeForDate(places, today);
  const located = sorted.filter((p) => at(p));
  const missing = sorted.filter((p) => !at(p));
  const first = located[0], lastPlace = located[located.length - 1];

  const pins: MapPin[] = [
    ...(home ? [{ id: 'home', at: { lat: home.lat, lon: home.lon }, color: '#64748b', badge: '🏠', label: home.name, state: 'home' as const, size: 28 }] : []),
    ...sorted.flatMap((p, i) => {
      const pos = at(p);
      if (!pos) return [];
      const nights = Math.max(0, daysInclusive(p.from, p.to) - 1);
      const state: MapPin['state'] = current?.id === p.id ? 'now' : p.to < today ? 'past' : p.from > today ? 'future' : 'past';
      return [{ id: p.id, at: pos, color: p.color, badge: String(i + 1), label: p.name, state, size: 22 + Math.min(10, nights) }];
    }),
  ];
  const lines: MapLine[] = [
    ...(home && first ? [{ id: 'out', from: home, to: at(first)!, modes: segModes(trip.outbound), done: trip.startDate <= today }] : []),
    ...routes.filter((r) => at(r.from) && at(r.to)).map((r) => ({ id: r.key, from: at(r.from)!, to: at(r.to)!, modes: r.leg?.modes ?? [], done: r.date <= today })),
    ...(home && lastPlace ? [{ id: 'in', from: at(lastPlace)!, to: home, modes: segModes(trip.inbound), done: trip.endDate < today }] : []),
  ];
  const km = lines.reduce((s, l) => s + distanceKm(l.from, l.to), 0);

  return (
    <div className="map-page">
      <MapCanvas
        pins={pins}
        lines={lines}
        fitKey={`${showAll}:${pins.length}`}
        focus={showAll ? undefined : located.map((p) => at(p)!)}
        onPin={(id) => setSel(id === 'home' ? { kind: 'home' } : { kind: 'place', id })}
        onLine={(id) => setSel(id === 'out' || id === 'in' ? { kind: id } : { kind: 'route', key: id })}
        controls={home ? (
          <button
            type="button"
            className={`map-ctrl__btn${showAll ? ' map-ctrl__btn--on' : ''}`}
            aria-label={showAll ? 'Nur die Reiseorte zeigen' : 'Mit Zuhause zeigen'}
            aria-pressed={showAll}
            onClick={() => setShowAll((v) => !v)}
          >
            <span aria-hidden="true">🏠</span>
          </button>
        ) : undefined}
      >
        <div className="map-top map-overlay">
          <button className="map-glass map-top__back" aria-label="Zurück" onClick={() => navigate(-1)}><Icon name="back" /></button>
          <div className="map-glass map-top__title">
            <strong>{trip.name}</strong>
            <span>
              {places.length} {places.length === 1 ? 'Ort' : 'Orte'} · {lines.length} {lines.length === 1 ? 'Strecke' : 'Strecken'}
              {km > 0 && <> · ≈ {nf.format(km)} km</>}
            </span>
          </div>
        </div>
        <div className="map-bottom map-overlay">
          {(missing.length > 0 || !home) && (
            <div className="map-glass map-todo">
              {missing.length > 0 && (
                <p>
                  📍 Ohne Position:{' '}
                  {missing.map((p, i) => (
                    <span key={p.id}>{i > 0 && ', '}<button className="link" onClick={() => setEditPlace(p)}>{p.name}</button></span>
                  ))}
                </p>
              )}
              {!home && <p>🏠 <button className="link" onClick={() => setEditHome(true)}>Zuhause festlegen</button> – dann erscheinen Hin- und Rückreise.</p>}
            </div>
          )}
          <span className="map-credit">Kartendaten: Natural Earth · GeoNames</span>
        </div>
      </MapCanvas>

      {sel?.kind === 'place' && (() => {
        const p = places.find((x) => x.id === sel.id);
        return p ? <PlaceDetail place={p} no={sorted.indexOf(p) + 1} data={data} onClose={() => setSel(null)} onEdit={() => { setSel(null); setEditPlace(p); }} /> : null;
      })()}
      {sel?.kind === 'route' && (() => {
        const r = routes.find((x) => x.key === sel.key);
        return r ? (
          <JourneyDetail
            title={`${r.from.name} → ${r.to.name}`}
            date={r.date}
            segments={r.leg?.segments ?? r.leg?.modes.map((mode) => ({ mode })) ?? []}
            from={at(r.from)}
            to={at(r.to)}
            costs={routeExpenses(r.key, data.expenses, trip, data.me.id).reduce((s, x) => s + x.eur, 0)}
            note={r.leg?.note}
            onClose={() => setSel(null)}
            onEdit={() => { setSel(null); setEditRoute(r); }}
            onDays={() => navigate(`/tage?strecke=${encodeURIComponent(r.key)}`)}
          />
        ) : null;
      })()}
      {(sel?.kind === 'out' || sel?.kind === 'in') && (
        <JourneyDetail
          title={sel.kind === 'out' ? `Hinreise · ${home?.name ?? ''} → ${first?.name ?? ''}` : `Rückreise · ${lastPlace?.name ?? ''} → ${home?.name ?? ''}`}
          date={sel.kind === 'out' ? trip.outbound?.[0]?.departAt?.slice(0, 10) ?? trip.startDate : trip.inbound?.[0]?.departAt?.slice(0, 10) ?? trip.endDate}
          segments={(sel.kind === 'out' ? trip.outbound : trip.inbound) ?? []}
          from={sel.kind === 'out' ? home ?? undefined : lastPlace && at(lastPlace)}
          to={sel.kind === 'out' ? first && at(first) : home ?? undefined}
          onClose={() => setSel(null)}
          onEdit={() => { const k = sel.kind; setSel(null); setEditJourney(k === 'out' ? 'outbound' : 'inbound'); }}
        />
      )}
      {sel?.kind === 'home' && home && (
        <Sheet title={`🏠 ${home.name}`} onClose={() => setSel(null)}>
          <p className="hint" style={{ margin: '-6px 4px 14px' }}>Start und Ziel deiner Reise. Nur auf diesem Gerät gespeichert.</p>
          <button className="btn btn--light" onClick={() => { setSel(null); setEditHome(true); }}>Zuhause ändern</button>
        </Sheet>
      )}

      {editPlace && <PlaceSheet place={editPlace} data={data} onClose={() => setEditPlace(null)} />}
      {editRoute && <LegSheet route={editRoute} tripId={trip.id} onClose={() => setEditRoute(null)} />}
      {editJourney && <TripJourneySheet trip={trip} which={editJourney} onClose={() => setEditJourney(null)} />}
      {editHome && <HomeSheet home={home ?? undefined} onClose={() => setEditHome(false)} />}
    </div>
  );
}

function segModes(s?: LegSegment[]): TransportMode[] {
  return [...new Set((s ?? []).map((x) => x.mode))];
}

function PlaceDetail({ place, no, data, onClose, onEdit }: { place: Place; no: number; data: TripData; onClose: () => void; onEdit: () => void }) {
  const navigate = useNavigate();
  const { trip, places, expenses, me, categoryById } = data;
  const today = todayISO();
  const st = placeStats(place, places, expenses, trip, me.id, today);
  const list = placeExpenses(place, places, expenses, trip, me.id);
  const total = list.reduce((s, x) => s + x.eur, 0);
  const cats = topCategories(list, 4);
  const nights = Math.max(0, daysInclusive(place.from, place.to) - 1);
  const status = st.isCurrent ? 'Du bist gerade hier' : st.isFuture ? `Ab ${formatShortDate(place.from)}` : 'Schon besucht';
  return (
    <Sheet onClose={onClose}>
      <div className="detail-head">
        <span className="detail-no" style={{ background: place.color }}>{no}</span>
        <div>
          <h2 className="sheet__title" style={{ margin: 0 }}>{place.name}</h2>
          <p className="muted small" style={{ margin: 0 }}>
            {formatShortDate(place.from)} – {formatShortDate(place.to)} · {nights} {nights === 1 ? 'Nacht' : 'Nächte'} · {status}
          </p>
        </div>
      </div>
      <div className="detail-kpis">
        <div><span>Ausgaben</span><strong>{formatEurWhole(total)}</strong><em>inkl. gebuchter Tage</em></div>
        <div><span>Pro Tag</span><strong>{st.perDay !== undefined ? formatEurWhole(st.perDay) : '–'}</strong><em>{st.days ? `${st.days} ${st.days === 1 ? 'Tag' : 'Tage'} bisher` : 'noch nicht da'}</em></div>
        {place.budget ? (
          <div className={total > place.budget ? 'neg' : ''}><span>Budget</span><strong>{Math.round((total / place.budget) * 100)} %</strong><em>von {formatEurWhole(place.budget)}</em></div>
        ) : null}
      </div>
      {cats.length > 0 && (
        <div className="detail-cats">
          {cats.map((c) => (
            <div key={c.categoryId} className="detail-cat">
              <span className="detail-cat__name">{categoryById.get(c.categoryId)?.emoji} {shortCategoryName(categoryById.get(c.categoryId))}</span>
              <span className="detail-cat__bar"><span style={{ width: `${(c.eur / cats[0]!.eur) * 100}%`, background: place.color }} /></span>
              <span className="detail-cat__val">{formatEurWhole(c.eur)}</span>
            </div>
          ))}
        </div>
      )}
      {list.length > 0 ? (
        <div className="card card--list" style={{ marginTop: 12 }}>
          {list.slice(0, 5).map(({ expense: e, eur }) => (
            <button key={e.id} className="list-item" onClick={() => navigate(`/ausgabe/${e.id}`)}>
              <span aria-hidden="true">{categoryById.get(e.categoryId)?.emoji}</span>
              <span className="list-item__main">
                {e.description || shortCategoryName(categoryById.get(e.categoryId))}
                <span className="row__sub" style={{ display: 'block' }}>{formatShortDate(e.date)}</span>
              </span>
              <span className="list-item__value">{formatEurWhole(eur)}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="hint" style={{ margin: '12px 4px 0' }}>Hier sind noch keine Ausgaben erfasst.</p>
      )}
      <div className="detail-actions">
        <button className="btn btn--light" onClick={onEdit}>Ort bearbeiten</button>
        <button className="btn" onClick={() => navigate(`/tage?ort=${place.id}`)}>Alle Tage hier</button>
      </div>
    </Sheet>
  );
}

function JourneyDetail({ title, date, segments, from, to, costs, note, onClose, onEdit, onDays }: {
  title: string; date: string; segments: LegSegment[]; from?: LatLon; to?: LatLon; costs?: number; note?: string;
  onClose: () => void; onEdit: () => void; onDays?: () => void;
}) {
  const km = from && to ? distanceKm(from, to) : undefined;
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="muted small" style={{ margin: '-8px 4px 12px' }}>
        {formatShortDate(date)}{km ? ` · ≈ ${nf.format(km)} km Luftlinie` : ''}{costs ? ` · Kosten ${formatEurWhole(costs)}` : ''}
      </p>
      {segments.length > 0 ? (
        <ol className="timeline">
          {segments.map((s, i) => (
            <li key={i}>
              <span className="timeline__icon"><TransportIcon mode={s.mode} /></span>
              <div>
                <strong>{s.number && s.number.toLowerCase().startsWith(modeLabel(s.mode).split('/')[0]!.toLowerCase()) ? s.number : `${modeLabel(s.mode)}${s.number ? ` ${s.number}` : ''}`}</strong>
                <span className="muted small" style={{ display: 'block' }}>
                  {[timeOf(s.departAt) && `ab ${formatShortDate(s.departAt!.slice(0, 10))}, ${timeOf(s.departAt)}`, timeOf(s.arriveAt) && `an ${timeOf(s.arriveAt)}`].filter(Boolean).join(' · ') || 'ohne Zeiten'}
                </span>
                {i < segments.length - 1 && s.to && <span className="timeline__stop">Zwischenstopp {s.to}</span>}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="hint" style={{ margin: '0 4px' }}>Noch keine Verkehrsmittel eingetragen.</p>
      )}
      {note && <p className="small" style={{ margin: '10px 4px 0' }}>{note}</p>}
      <div className="detail-actions">
        <button className="btn btn--light" onClick={onEdit}>Bearbeiten</button>
        {onDays && <button className="btn" onClick={onDays}>Ausgaben</button>}
      </div>
    </Sheet>
  );
}
