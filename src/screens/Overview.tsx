import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LegSheet, ModeIcons } from '../components/LegSheet';
import { interleave, type Route } from '../lib/legs';
import { Icon } from '../components/Icon';
import { ExpenseRow } from '../components/ExpenseRow';
import { TripSwitcher } from '../components/TripSwitcher';
import type { TripData } from '../data/useTripData';
import { daysInclusive, diffDays, formatShortDate, todayISO } from '../lib/dates';
import { formatEurWhole } from '../lib/money';
import { placeForDate, placeWindow } from '../lib/places';
import { nextMilestone } from '../lib/milestone';
import { TransportIcon } from '../components/TransportIcon';
import { budgetStatus, placeStats, subBudgets, type Scope } from '../lib/budget';
import { shortCategoryName } from '../lib/derive';
import { listDates } from '../lib/periods';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { exportBackupFile, needsBackupReminder, SETTING_BACKUP_SNOOZE, SETTING_LAST_BACKUP } from '../db/backup';

const SCOPE_KEY = 'bv-scope';

export function Overview({ data }: { data: TripData }) {
  const navigate = useNavigate();
  const { trip, places, legs, expenses, me } = data;
  const [editRoute, setEditRoute] = useState<Route | null>(null);
  const [scope, setScopeState] = useState<Scope>(() => (localStorage.getItem(SCOPE_KEY) === 'group' ? 'group' : 'me'));
  const setScope = (v: Scope) => { setScopeState(v); localStorage.setItem(SCOPE_KEY, v); };
  const today = todayISO();
  const tripDays = daysInclusive(trip.startDate, trip.endDate);
  const dayNo = diffDays(trip.startDate, today) + 1;
  const currentPlace = placeForDate(places, today);

  let eyebrow: string;
  if (dayNo < 1) eyebrow = dayNo === 0 ? 'Morgen geht’s los' : `Noch ${1 - dayNo} Tage bis zur Abreise`;
  else if (dayNo === 1) eyebrow = `Heute geht’s los · Tag 1 von ${tripDays}${currentPlace ? ` · ${currentPlace.name}` : ''}`;
  else if (dayNo > tripDays) eyebrow = 'Reise beendet';
  else eyebrow = `Tag ${dayNo} von ${tripDays}${currentPlace ? ` · ${currentPlace.name}` : ''}`;

  const backupInfo = useLiveQuery(async () => ({
    last: (await db.settings.get(SETTING_LAST_BACKUP))?.value as number | undefined,
    snoozed: (await db.settings.get(SETTING_BACKUP_SNOOZE))?.value as number | undefined,
  }), []);
  const lastChange = Math.max(0, trip.updatedAt, ...expenses.map((e) => e.updatedAt), ...data.settlements.map((x) => x.createdAt ?? 0));
  const showBackup = !!backupInfo && needsBackupReminder({ lastBackup: backupInfo.last, snoozedAt: backupInfo.snoozed, lastChange: expenses.length ? lastChange : 0, now: Date.now() });
  const now = new Date();
  const milestone = nextMilestone(trip, data.routes, today, `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
  const milestoneMode = (() => {
    if (!milestone) return undefined;
    if (milestone.text === 'Abreise') return trip.outbound?.[0]?.mode;
    if (milestone.text === 'Rückreise') return trip.inbound?.[0]?.mode;
    return data.routes.find((r) => milestone.text.endsWith(`nach ${r.to.name}`))?.leg?.modes[0];
  })();
  // All places scroll sideways; the list starts at the previous/current place.
  const placesRef = useRef<HTMLDivElement>(null);
  const firstShownId = placeWindow(places, today)[0]?.id;
  useEffect(() => {
    const box = placesRef.current;
    const el = box?.querySelector<HTMLElement>(`[data-place="${firstShownId}"]`);
    if (box && el) box.scrollLeft = el.offsetLeft - box.offsetLeft - 18;
  }, [firstShownId]);
  const group = data.participants.length > 1;
  const effScope: Scope = group ? scope : 'me';
  const s = budgetStatus(trip, expenses, me.id, today, effScope);
  const scopeLabel = effScope === 'me' ? 'dein Anteil' : 'Gruppe gesamt';
  const todays = expenses
    .filter((e) => listDates(e).includes(today))
    .sort((a, b) => Number(a.date !== today) - Number(b.date !== today) || b.createdAt - a.createdAt);
  const localCurrency = trip.currencies[0];
  const lastRate = [...expenses].filter((e) => e.currency === localCurrency).sort((a, b) => b.date.localeCompare(a.date))[0]?.rate;
  const local = (eurCents: number) =>
    localCurrency && localCurrency !== 'EUR' && lastRate
      ? `≈ ${new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format((eurCents / 100) * lastRate)} ${localCurrency}`
      : null;
  const hasBudget = s.budget > 0;
  const showAvailable = hasBudget && s.availableToday !== undefined && s.dailyTarget !== undefined;
  const spentTotal = s.prepaid + s.soFar;
  const overSubs = subBudgets(trip, places, expenses, me.id)
    .filter((x) => x.spent > x.budget)
    .map((x) => (x.kind === 'place' ? places.find((p) => p.id === x.id)?.name : shortCategoryName(data.categoryById.get(x.id))) ?? '');

  return (
    <div className="page">
      <header className="page-head">
        <div style={{ minWidth: 0 }}>
          <p className="eyebrow eyebrow--small">{eyebrow}</p>
          <TripSwitcher trip={trip} />
        </div>
        <div className="head-actions">
          <button className="round-btn" aria-label="Reise, Orte und Budgets" data-tour="menu" onClick={() => navigate('/menue')}>
            <Icon name="menu" />
          </button>
          <button className="round-btn" aria-label="Einstellungen" data-tour="settings" onClick={() => navigate('/einstellungen')}>
            <Icon name="gear" />
          </button>
        </div>
      </header>

      {milestone && (milestone.text !== 'Abreise' || milestone.time || milestone.detail) && (
        <p className="milestone">
          {milestoneMode && <TransportIcon mode={milestoneMode} />}
          <span>
            <strong>{milestone.when}{milestone.time ? ` ${milestone.time}` : ''}</strong> · {milestone.text}
            {milestone.detail && <span className="milestone__detail"> · {milestone.detail}</span>}
          </span>
        </p>
      )}

      <section className="hero" data-tour="hero">
        {showAvailable ? (
          <>
            <p className="hero__label">
              {s.availableToday! >= 0 ? 'Heute noch verfügbar' : 'Heute über dem Tagesziel'}
              {group ? ` · ${scopeLabel}` : ''}
            </p>
            <div className="hero__amount">
              <span className="hero__big">{formatEurWhole(Math.abs(s.availableToday!))}</span>
              {local(Math.abs(s.availableToday!)) && <span className="hero__sub">{local(Math.abs(s.availableToday!))}</span>}
            </div>
            <div className={`hero__bar${s.availableToday! < 0 ? ' hero__bar--over' : ''}`} aria-hidden="true">
              <span style={{ width: `${Math.min(100, s.dailyTarget! > 0 ? (s.spentToday / s.dailyTarget!) * 100 : 100)}%` }} />
            </div>
            <div className="hero__foot">
              <span>Heute {formatEurWhole(s.spentToday)} ausgegeben</span>
              <span>Tagesziel {formatEurWhole(Math.max(0, s.dailyTarget!))}</span>
            </div>
          </>
        ) : (
          <>
            <p className="hero__label">Heute ausgegeben · {scopeLabel}</p>
            <div className="hero__amount">
              <span className="hero__big">{formatEurWhole(s.spentToday)}</span>
              {local(s.spentToday) && <span className="hero__sub">{local(s.spentToday)}</span>}
            </div>
            <div className="hero__foot">
              <span>Vor Ort bisher {formatEurWhole(s.soFar)}</span>
              {hasBudget ? (
                <span>Budget {formatEurWhole(s.budget)}</span>
              ) : (
                <Link to="/budgets" className="hero__link">Budget festlegen</Link>
              )}
            </div>
          </>
        )}
      </section>

      {s.warning !== 'none' && s.forecast !== undefined && (
        <div className={`notice${s.warning === 'yellow' ? ' notice--yellow' : ''}`} role="status">
          <Icon name="warning" />
          <div>
            <strong>
              Prognose {formatEurWhole(s.forecast)} –{' '}
              {s.forecast > s.budget ? `${formatEurWhole(s.forecast - s.budget)} über Budget` : s.forecast === s.budget ? 'genau am Budget' : `${Math.round((s.forecast / s.budget) * 100)} % vom Budget`}
              {s.forecastProvisional ? ' (vorläufig)' : ''}
            </strong>
            {s.savePerDay !== undefined && s.savePerDay > 0
              ? `Mit ${formatEurWhole(s.savePerDay)} weniger pro Tag bleibst du im Rahmen von ${formatEurWhole(s.budget)}.`
              : `Noch ${formatEurWhole(s.budget - s.forecast)} Luft bis ${formatEurWhole(s.budget)} – etwas sparsamer bleiben.`}
          </div>
        </div>
      )}

      {showBackup && (
        <div className="notice notice--info backup-notice">
          <Icon name="info" />
          <div>
            <strong>{backupInfo?.last ? 'Zeit für eine Sicherung' : 'Noch keine Sicherung'}</strong>
            Deine Daten liegen nur auf diesem iPhone. Sichere sie z. B. in iCloud Drive.
            <span className="backup-notice__actions">
              <button className="link" onClick={() => void exportBackupFile()}>Jetzt sichern</button>
              <button className="link link--muted" onClick={() => void db.settings.put({ key: SETTING_BACKUP_SNOOZE, value: Date.now() })}>Später</button>
            </span>
          </div>
        </div>
      )}

      {overSubs.length > 0 && (
        <Link to="/analyse" className="notice notice--yellow notice--link">
          <Icon name="warning" />
          <div>
            <strong>Teilbudget überschritten: {overSubs.join(', ')}</strong>
            Details in der Analyse.
          </div>
        </Link>
      )}

      {hasBudget ? (
        <section className="card budget-card">
          <div className="budget-card__head">
            <span className="budget-card__title">Budget</span>
            <span className="muted">{formatEurWhole(spentTotal)} von {formatEurWhole(s.budget)}</span>
          </div>
          <div className="budget-bar" aria-hidden="true">
            <span className="budget-bar__pre" style={{ width: `${Math.min(100, (s.prepaid / s.budget) * 100)}%` }} />
            <span className="budget-bar__site" style={{ width: `${Math.max(0, Math.min(100 - (s.prepaid / s.budget) * 100, (s.soFar / s.budget) * 100))}%` }} />
          </div>
          <div className="budget-card__legend">
            <span><i className="dot dot--pre" /> Vorab {formatEurWhole(s.prepaid)}</span>
            <span><i className="dot dot--site" /> Vor Ort {formatEurWhole(s.soFar)}</span>
            {s.avgPerDay !== undefined && <span>Ø {formatEurWhole(s.avgPerDay)}/Tag</span>}
          </div>
          {s.warning === 'none' && s.forecast !== undefined && (
            <p className="muted small" style={{ margin: '10px 0 0' }}>
              Prognose {formatEurWhole(s.forecast)}{s.forecastProvisional ? ' (vorläufig)' : ''} · im Rahmen
            </p>
          )}
          {s.fixedFuture > 0 && (
            <p className="muted small" style={{ margin: '4px 0 0' }}>Bereits gebucht für die kommenden Tage: {formatEurWhole(s.fixedFuture)}</p>
          )}
          {group && (
            <span className="seg budget-card__scope" role="group" aria-label="Berechnung">
              <button aria-pressed={scope === 'me'} onClick={() => setScope('me')}>Mein Anteil</button>
              <button aria-pressed={scope === 'group'} onClick={() => setScope('group')}>Gruppe gesamt</button>
            </span>
          )}
        </section>
      ) : (
        s.prepaid > 0 && (
          <div className="notice notice--info">
            <Icon name="info" />
            <div>
              <strong>Vorab bezahlt: {formatEurWhole(s.prepaid)}</strong>
              Flug, Versicherung & Co. zählen zum Gesamtbudget, nicht zum Tagesdurchschnitt.
            </div>
          </div>
        )
      )}

      {places.length > 0 && (
        <>
          <h2 className="section-title">
            <span>
              Orte{' '}
              <span className="section-title__meta">
                {places.length} {places.length === 1 ? 'Ort' : 'Orte'} · {data.routes.length} {data.routes.length === 1 ? 'Strecke' : 'Strecken'}
              </span>
            </span>
          </h2>
          <div className="places" ref={placesRef}>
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
              const st = placeStats(p, places, expenses, trip, me.id, today, effScope);
              const isNow = st.isCurrent;
              const started = !st.isFuture;
              return (
                <button key={p.id} data-place={p.id} className={`place${isNow ? ' place--now' : ''}`} onClick={() => navigate(`/tage?ort=${p.id}`)}>
                  <div className="place__name">{p.name}</div>
                  <div className="place__val">{st.perDay !== undefined ? formatEurWhole(st.perDay) : '–'}</div>
                  <div className="place__sub">
                    {!started || st.days === 0 ? `ab ${formatShortDate(p.from)}` : isNow ? 'pro Tag · jetzt' : `pro Tag · ${st.days} T.`}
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
          todays.map((e) => <ExpenseRow key={e.id} expense={e} data={data} date={today} />)
        )}
      </section>
      {editRoute && <LegSheet route={editRoute} tripId={trip.id} onClose={() => setEditRoute(null)} />}
    </div>
  );
}
