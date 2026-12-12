import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExpenseRow } from '../components/ExpenseRow';
import { LegSheet, ModeIcons } from '../components/LegSheet';
import { TransportIcon } from '../components/TransportIcon';
import type { TripData } from '../data/useTripData';
import { formatDayHeader, todayISO } from '../lib/dates';
import { sumMyEur } from '../lib/derive';
import { interleave, modeLabel, routesOnDate, type Route } from '../lib/legs';
import { formatEur } from '../lib/money';
import { placesOnDate } from '../lib/places';
import { placeFraction } from '../lib/assignment';
import type { Expense } from '../lib/types';

export function Days({ data }: { data: TripData }) {
  const { trip, places, legs, routes, expenses, me } = data;
  const [params, setParams] = useSearchParams();
  const [editRoute, setEditRoute] = useState<Route | null>(null);
  const placeFilter = params.get('ort');
  const routeFilter = params.get('strecke');
  const today = todayISO();
  const selectedRoute = routeFilter ? routes.find((r) => r.key === routeFilter) : undefined;

  let filtered = expenses;
  if (placeFilter) filtered = expenses.filter((e) => placeFraction(e, places, placeFilter) > 0);
  else if (selectedRoute) filtered = expenses.filter((e) => e.routeKey === selectedRoute.key || (e.date === selectedRoute.date && !e.routeKey));

  const byDate = new Map<string, Expense[]>();
  for (const e of filtered) {
    const list = byDate.get(e.date) ?? [];
    list.push(e);
    byDate.set(e.date, list);
  }
  const dates = [...byDate.keys()].sort((a, b) => b.localeCompare(a));
  const allDays = new Set(expenses.map((e) => e.date)).size;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{trip.name} · {allDays} {allDays === 1 ? 'Tag' : 'Tage'} erfasst</p>
          <h1 className="title">Tage</h1>
        </div>
      </header>

      {places.length > 0 && (
        <div className="chips" role="group" aria-label="Nach Ort oder Strecke filtern">
          <button className={`chip${!placeFilter && !routeFilter ? ' chip--on' : ''}`} onClick={() => setParams({})}>Alle Orte</button>
          {interleave(places, legs).map((item) =>
            item.kind === 'place' ? (
              <button
                key={item.place.id}
                className={`chip${placeFilter === item.place.id ? ' chip--on' : ''}`}
                onClick={() => setParams({ ort: item.place.id })}
              >
                {item.place.name}
              </button>
            ) : (
              <button
                key={item.route.key}
                className={`chip chip--route${routeFilter === item.route.key ? ' chip--on' : ''}`}
                aria-label={`Strecke ${item.route.from.name} nach ${item.route.to.name}`}
                onClick={() => setParams({ strecke: item.route.key })}
              >
                {item.route.leg?.modes.length ? <ModeIcons modes={item.route.leg.modes} /> : null}
                <span aria-hidden="true">→</span>
              </button>
            ),
          )}
        </div>
      )}

      {selectedRoute && (
        <section className="card route-card">
          <div className="route-card__head">
            <span className="route-card__title">{selectedRoute.from.name} → {selectedRoute.to.name}</span>
            <button className="link" onClick={() => setEditRoute(selectedRoute)}>Bearbeiten</button>
          </div>
          <span className="muted small">Reisetag: {formatDayHeader(selectedRoute.date, today)}</span>
          {selectedRoute.leg?.modes.length ? (
            <div className="route-card__modes">
              {selectedRoute.leg.modes.map((m) => (
                <span key={m} className="route-card__mode"><TransportIcon mode={m} />{modeLabel(m)}</span>
              ))}
            </div>
          ) : (
            <button className="link" style={{ textAlign: 'left' }} onClick={() => setEditRoute(selectedRoute)}>+ Verkehrsmittel angeben</button>
          )}
          {selectedRoute.leg?.note && <p className="small">{selectedRoute.leg.note}</p>}
        </section>
      )}

      {dates.length === 0 && (
        <div className="card empty" style={{ marginTop: 16 }}>
          <span className="empty__emoji">🧾</span>
          Noch keine Ausgaben{placeFilter ? ' an diesem Ort' : selectedRoute ? ' an diesem Reisetag' : ''}.
        </div>
      )}

      {dates.map((date) => {
        const list = byDate.get(date)!.sort((a, b) => b.createdAt - a.createdAt);
        const placeLabel = placesOnDate(places, date).map((p) => p.name).join(' → ');
        const travelModes = routesOnDate(routes, date).flatMap((r) => r.leg?.modes ?? []);
        return (
          <section key={date}>
            <div className="day-head">
              <span className="day-head__date">
                {formatDayHeader(date, today)}
                {placeLabel && <span className="day-head__place"> · {placeLabel}</span>}
                {travelModes.length > 0 && <> <ModeIcons modes={[...new Set(travelModes)]} /></>}
              </span>
              <span className="day-head__sum">{formatEur(sumMyEur(list, trip, me.id))}</span>
            </div>
            <div className="card card--list">
              {list.map((e) => <ExpenseRow key={e.id} expense={e} data={data} />)}
            </div>
          </section>
        );
      })}

      {editRoute && <LegSheet route={editRoute} tripId={trip.id} onClose={() => setEditRoute(null)} />}
    </div>
  );
}
