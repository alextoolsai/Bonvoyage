import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LegSheet, ModeIcons } from '../components/LegSheet';
import { interleave, type Route } from '../lib/legs';
import { Icon } from '../components/Icon';
import { ExpenseRow } from '../components/ExpenseRow';
import { TripSwitcher } from '../components/TripSwitcher';
import type { TripData } from '../data/useTripData';
import { daysInclusive, diffDays, formatShortDate, todayISO } from '../lib/dates';
import { sumMyEur } from '../lib/derive';
import { formatEurWhole } from '../lib/money';
import { placeForDate } from '../lib/places';
import { placeFraction } from '../lib/assignment';
import { myEur } from '../lib/derive';

export function Overview({ data }: { data: TripData }) {
  const navigate = useNavigate();
  const { trip, places, legs, expenses, me } = data;
  const [editRoute, setEditRoute] = useState<Route | null>(null);
  const today = todayISO();
  const tripDays = daysInclusive(trip.startDate, trip.endDate);
  const dayNo = diffDays(trip.startDate, today) + 1;
  const currentPlace = placeForDate(places, today);

  let eyebrow: string;
  if (dayNo < 1) eyebrow = `Noch ${1 - dayNo} ${1 - dayNo === 1 ? 'Tag' : 'Tage'} bis zur Abreise`;
  else if (dayNo > tripDays) eyebrow = 'Reise beendet';
  else eyebrow = `Tag ${dayNo} von ${tripDays}${currentPlace ? ` · ${currentPlace.name}` : ''}`;

  const todays = expenses.filter((e) => e.date === today).sort((a, b) => b.createdAt - a.createdAt);
  const todayEur = sumMyEur(todays, trip, me.id);
  const prepaid = sumMyEur(expenses.filter((e) => e.isPrepaid), trip, me.id);
  const onSite = expenses.filter((e) => !e.isPrepaid);
  const onSiteEur = sumMyEur(onSite, trip, me.id);
  const elapsed = Math.min(Math.max(dayNo, 0), tripDays);
  const localCurrency = trip.currencies[0];
  const lastRate = [...expenses].filter((e) => e.currency === localCurrency).sort((a, b) => b.date.localeCompare(a.date))[0]?.rate;

  return (
    <div className="page">
      <header className="page-head">
        <div style={{ minWidth: 0 }}>
          <p className="eyebrow">{eyebrow}</p>
          <TripSwitcher trip={trip} />
        </div>
        <button className="round-btn" aria-label="Menü" onClick={() => navigate('/menue')}>
          <Icon name="menu" />
        </button>
      </header>

      <section className="hero">
        <p className="hero__label">Heute ausgegeben · dein Anteil</p>
        <div className="hero__amount">
          <span className="hero__big">{formatEurWhole(todayEur)}</span>
          {localCurrency && localCurrency !== 'EUR' && lastRate && (
            <span className="hero__sub">≈ {new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format((todayEur / 100) * lastRate)} {localCurrency}</span>
          )}
        </div>
        <div className="hero__foot">
          <span>Vor Ort bisher {formatEurWhole(onSiteEur)}</span>
          <span>{elapsed > 0 ? `Ø ${formatEurWhole(onSiteEur / elapsed)}/Tag` : 'Budget folgt in M2'}</span>
        </div>
      </section>

      {prepaid > 0 && (
        <div className="notice notice--info">
          <Icon name="info" />
          <div>
            <strong>Vorab bezahlt: {formatEurWhole(prepaid)}</strong>
            Flug, Versicherung & Co. zählen zum Gesamtbudget, nicht zum Tagesdurchschnitt.
          </div>
        </div>
      )}

      {places.length > 0 && (
        <>
          <h2 className="section-title">Orte</h2>
          <div className="places">
            {interleave(places, legs).map((item) => {
              if (item.kind === 'route') {
                const r = item.route;
                const modes = r.leg?.modes ?? [];
                return (
                  <button
                    key={r.key}
                    className={`route-link${modes.length === 0 ? ' route-link--empty' : ''}`}
                    aria-label={`Strecke ${r.from.name} nach ${r.to.name} bearbeiten`}
                    onClick={() => setEditRoute(r)}
                  >
                    {modes.length > 0 && <ModeIcons modes={modes} />}
                    <Icon name="chevron" className="route-link__arrow" />
                    {modes.length === 0 && <span className="route-link__add">+</span>}
                  </button>
                );
              }
              const p = item.place;
              const isNow = currentPlace?.id === p.id;
              const started = p.from <= today;
              const daysThere = started ? Math.min(daysInclusive(p.from, p.to), daysInclusive(p.from, today)) : 0;
              const spent = onSite.reduce((sum, e) => sum + myEur(e, trip, me.id) * placeFraction(e, places, p.id), 0);
              return (
                <button key={p.id} className={`place${isNow ? ' place--now' : ''}`} onClick={() => navigate(`/tage?ort=${p.id}`)}>
                  <div className="place__name">{p.name}</div>
                  <div className="place__val">{started && daysThere > 0 ? formatEurWhole(spent / daysThere) : '–'}</div>
                  <div className="place__sub">
                    {!started ? `ab ${formatShortDate(p.from)}` : isNow ? 'pro Tag · jetzt' : `pro Tag · ${daysThere} T.`}
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      <section className="card card--list" style={{ marginTop: 18 }}>
        <div className="section-title" style={{ margin: '12px 0 4px' }}>
          <span>Heute</span>
          <Link to="/tage" className="link" style={{ fontSize: 16 }}>Alle Tage</Link>
        </div>
        {todays.length === 0 ? (
          <p className="empty">
            Heute noch nichts erfasst.
            <br />
            Tippe unten auf <strong>+</strong>.
          </p>
        ) : (
          todays.map((e) => <ExpenseRow key={e.id} expense={e} data={data} />)
        )}
      </section>
      {editRoute && <LegSheet route={editRoute} tripId={trip.id} onClose={() => setEditRoute(null)} />}
    </div>
  );
}
