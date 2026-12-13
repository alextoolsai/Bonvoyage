import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ExpenseRow } from '../components/ExpenseRow';
import { LegSheet, ModeIcons } from '../components/LegSheet';
import { TransportIcon } from '../components/TransportIcon';
import type { TripData } from '../data/useTripData';
import { formatDayHeader, todayISO } from '../lib/dates';
import { myEur } from '../lib/derive';
import { groupByListDate, portionOn } from '../lib/periods';
import { portionPlaceShares } from '../lib/budget';
import { interleave, modeLabel, routesOnDate, type Route } from '../lib/legs';
import { formatEur } from '../lib/money';
import { placesOnDate } from '../lib/places';
import type { Expense } from '../lib/types';

export function Days({ data }: { data: TripData }) {
  const { trip, places, legs, routes, expenses, me } = data;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [editRoute, setEditRoute] = useState<Route | null>(null);
  const placeFilter = params.get('ort');
  const routeFilter = params.get('strecke');
  const catFilter = params.get('kat');
  const today = todayISO();
  const selectedRoute = routeFilter ? routes.find((r) => r.key === routeFilter) : undefined;

  let filtered = catFilter ? expenses.filter((e) => e.categoryId === catFilter) : expenses;
  if (selectedRoute) filtered = filtered.filter((e) => e.routeKey === selectedRoute.key || (e.date === selectedRoute.date && !e.routeKey));

  const byDate = groupByListDate(filtered);
  if (placeFilter) {
    // Keep a row only on the days it counts for this place (period shares by the place of each day).
    for (const [date, list] of byDate) {
      const kept = list.filter((e) => portionPlaceShares(e, portionOn(e, date) ? date : e.date, places).some((s) => s.placeId === placeFilter));
      if (kept.length) byDate.set(date, kept);
      else byDate.delete(date);
    }
  } else if (selectedRoute) {
    for (const [date, list] of byDate) {
      const kept = list.filter((e) => date === e.date || e.routeKey === selectedRoute.key);
      if (kept.length) byDate.set(date, kept);
      else byDate.delete(date);
    }
  }
  // Future days that only carry shares of booked periods would push today down: leave them out.
  for (const [date, list] of byDate) if (date > today && list.every((e) => e.date !== date)) byDate.delete(date);
  const dates = [...byDate.keys()].sort((a, b) => b.localeCompare(a));
  /** My EUR on a day: sum of the day portions shown (a booking outside its period counts 0 there). */
  const daySum = (list: Expense[], date: string) =>
    list.reduce((sum, e) => sum + myEur(e, trip, me.id) * (portionOn(e, date)?.fraction ?? 0), 0);
  const allDays = new Set(expenses.map((e) => e.date)).size;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{trip.name} · {allDays} {allDays === 1 ? 'Tag' : 'Tage'} erfasst</p>
          <h1 className="title">Tage</h1>
        </div>
        <button className="round-btn globe-btn" aria-label="Reisekarte" onClick={() => navigate('/karte')}>
          <span aria-hidden="true">🌍</span>
        </button>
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

      {catFilter && (
        <div className="filter-note">
          <span>
            {data.categoryById.get(catFilter)?.emoji} {data.categoryById.get(catFilter)?.name ?? 'Kategorie'}
          </span>
          <button className="link" onClick={() => setParams({})}>Filter aufheben</button>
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
        // Normal rows first, grey daily shares of earlier bookings at the end.
        const list = byDate.get(date)!.sort((a, b) => Number(a.date !== date) - Number(b.date !== date) || b.createdAt - a.createdAt);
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
              <span className="day-head__sum">{formatEur(daySum(list, date))}</span>
            </div>
            <div className="card card--list">
              {list.map((e) => <ExpenseRow key={e.id} expense={e} data={data} date={date} />)}
            </div>
          </section>
        );
      })}

      {editRoute && <LegSheet route={editRoute} tripId={trip.id} onClose={() => setEditRoute(null)} />}
    </div>
  );
}
