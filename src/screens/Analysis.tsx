import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { TripData } from '../data/useTripData';
import { subBudgets } from '../lib/budget';
import { analyze, comparePlaces, DEFAULT_FILTER, type AnalysisFilter, type Analysis as AnalysisResult } from '../lib/analysis';
import { shortCategoryName } from '../lib/derive';
import { formatShortDate, todayISO } from '../lib/dates';
import { formatEur, formatEurWhole } from '../lib/money';


const REST_COLOR = '#B8BEC8';
/** Ring colours by rank (as in the design) – category colours are too similar to tell apart. */
const RING_COLORS = ['#3D6098', '#E07A3B', '#3A8FA8', '#DDA73A', '#8370C4', '#E08FA8'];
const BAR_PLOT_H = 160;
const BAR_LABEL_H = 24;
const SCOPE_KEY = 'bv-scope';

export function Analysis({ data }: { data: TripData }) {
  const navigate = useNavigate();
  const { trip, places, expenses, me, participants, categoryById } = data;
  const today = todayISO();
  const group = participants.length > 1;
  const [filter, setFilter] = useState<AnalysisFilter>(() => ({ ...DEFAULT_FILTER, scope: group && localStorage.getItem(SCOPE_KEY) === 'group' ? 'group' : 'me' }));
  const set = (f: Partial<AnalysisFilter>) => {
    const next = { ...filter, ...f };
    if (f.scope) localStorage.setItem(SCOPE_KEY, f.scope);
    setFilter(next);
  };
  const a = analyze(trip, places, expenses, me.id, today, filter);
  const cmp = comparePlaces(trip, places, expenses, me.id, today, { ...filter, period: { kind: 'all' } });
  const catName = (id: string) => (id === 'rest' ? 'Sonstige' : shortCategoryName(categoryById.get(id)));
  const catColor = (id: string) => {
    if (id === 'rest' || !a) return REST_COLOR;
    const i = a.slices.findIndex((s) => s.categoryId === id);
    return RING_COLORS[i] ?? REST_COLOR;
  };
  const subs = subBudgets(trip, places, expenses, me.id);
  const sameMonth = a && a.from.slice(0, 7) === a.to.slice(0, 7);
  const rangeLabel = a ? (a.from === a.to ? formatShortDate(a.from) : sameMonth ? `${Number(a.from.slice(8))}.–${formatShortDate(a.to)}` : `${formatShortDate(a.from)} – ${formatShortDate(a.to)}`) : '';

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{a ? `${rangeLabel} · vor Ort, ohne Vorab` : trip.name}</p>
          <h1 className="title">Analyse</h1>
        </div>
      </header>

      {group && (
        <span className="seg" style={{ marginBottom: 12 }} role="group" aria-label="Berechnung">
          <button aria-pressed={filter.scope === 'me'} onClick={() => set({ scope: 'me' })}>Mein Anteil</button>
          <button aria-pressed={filter.scope === 'group'} onClick={() => set({ scope: 'group' })}>Gruppe</button>
        </span>
      )}

      <div className="chips" role="group" aria-label="Zeitraum">
        <button className={`chip${filter.period.kind === 'all' ? ' chip--on' : ''}`} onClick={() => set({ period: { kind: 'all' } })}>Ganze Reise</button>
        <button className={`chip${filter.period.kind === 'last7' ? ' chip--on' : ''}`} onClick={() => set({ period: { kind: 'last7' } })}>Letzte 7 Tage</button>
        {places.map((p) => (
          <button
            key={p.id}
            className={`chip${filter.period.kind === 'place' && filter.period.placeId === p.id ? ' chip--on' : ''}`}
            onClick={() => set({ period: { kind: 'place', placeId: p.id } })}
          >
            {p.name}
          </button>
        ))}
      </div>
      <div className="chips" role="group" aria-label="Zahlung und Zahler" style={{ marginTop: 6 }}>
        {([['all', 'Bar + Karte'], ['cash', 'Nur bar'], ['card', 'Nur Karte']] as const).map(([v, l]) => (
          <button key={v} className={`chip chip--small${filter.payment === v ? ' chip--on' : ''}`} onClick={() => set({ payment: v })}>{l}</button>
        ))}
        {group && (
          <>
            <span className="chips__sep" aria-hidden="true" />
            <button className={`chip chip--small${filter.payer === 'all' ? ' chip--on' : ''}`} onClick={() => set({ payer: 'all' })}>Alle Zahler</button>
            {participants.map((p) => (
              <button key={p.id} className={`chip chip--small${filter.payer === p.id ? ' chip--on' : ''}`} onClick={() => set({ payer: p.id })}>
                {p.isMe ? 'Ich zahlte' : `${p.name} zahlte`}
              </button>
            ))}
          </>
        )}
      </div>

      {!a || a.total === 0 ? (
        <div className="card empty" style={{ marginTop: 14 }}>
          <span className="empty__emoji">📊</span>
          {!a ? 'Die Auswertung startet mit dem ersten Reisetag.' : 'Für diese Auswahl gibt es noch keine Ausgaben vor Ort.'}
        </div>
      ) : (
        <>
          <section className="card ring-card">
            <Donut a={a} color={catColor} />
            <ul className="legend">
              {a.slices.map((s) => (
                <li key={s.categoryId}>
                  <button
                    className="legend__row"
                    disabled={s.categoryId === 'rest'}
                    onClick={() => navigate(`/tage?kat=${s.categoryId}`)}
                  >
                    <i className="legend__dot" style={{ background: catColor(s.categoryId) }} />
                    <span className="legend__name">{catName(s.categoryId)}</span>
                    <span className="legend__val">{formatEurWhole(s.eur)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="card chart-card">
            <div className="chart-card__head">
              <span className="chart-card__title">Pro Tag</span>
              {a.targetPerDay !== undefined && <span className="muted small">Linie = Tagesziel {formatEurWhole(a.targetPerDay)}</span>}
            </div>
            <DayBars a={a} />
          </section>

          {cmp.rows.length > 1 && (
            <section className="card chart-card">
              <div className="chart-card__head"><span className="chart-card__title">Orte im Vergleich · pro Tag</span></div>
              {(() => {
                const max = Math.max(...cmp.rows.map((r) => r.perDay));
                return cmp.rows.map((r) => (
                  <div key={r.place.id} className="hbar">
                    <span className="hbar__name">{r.place.name}</span>
                    <span className="hbar__track"><span style={{ width: `${(r.perDay / max) * 100}%`, background: r.place.color }} /></span>
                    <span className="hbar__val">{formatEurWhole(r.perDay)}</span>
                  </div>
                ));
              })()}
              {cmp.comparison && cmp.comparison.pct >= 0.005 && (
                <p className="muted small" style={{ margin: '10px 0 0' }}>
                  {cmp.comparison.cheaper.name} ist {Math.round(cmp.comparison.pct * 100)} % günstiger pro Tag als {cmp.comparison.pricier.name}.
                  {cmp.comparison.category && ` Größter Unterschied: ${catName(cmp.comparison.category.categoryId)} (${cmp.comparison.category.pct <= -0.995 ? '−100' : `${cmp.comparison.category.pct > 0 ? '+' : '−'}${Math.abs(Math.round(cmp.comparison.category.pct * 100))}`} %).`}
                </p>
              )}
            </section>
          )}

          {subs.length > 0 && <SubBudgets subs={subs} data={data} />}

          <div className="kpis">
            {a.maxDay && a.maxDay.eur > 0 && <Kpi label="Teuerster Tag" value={`${formatShortDate(a.maxDay.date)} · ${formatEurWhole(a.maxDay.eur)}`} />}
            {a.cashShare !== undefined && <Kpi label="Bar bezahlt" value={`${Math.round(a.cashShare * 100)} %`} />}
            {a.biggest && (
              <Kpi
                label="Größte Ausgabe"
                value={`${formatEurWhole(a.biggest.eur)}`}
                sub={a.biggest.expense.description || shortCategoryName(categoryById.get(a.biggest.expense.categoryId))}
                onClick={() => navigate(`/ausgabe/${a.biggest!.expense.id}`)}
              />
            )}
            <Kpi label="Ø pro Tag" value={formatEurWhole(a.avgPerDay)} sub={`${a.days} ${a.days === 1 ? 'Tag' : 'Tage'}`} />
            {a.cardFees >= 0.5 && <Kpi label="Kartenaufschlag" value={formatEur(a.cardFees)} />}
          </div>
        </>
      )}
    </div>
  );
}

function SubBudgets({ subs, data }: { subs: ReturnType<typeof subBudgets>; data: TripData }) {
  const navigate = useNavigate();
  return (
    <section className="card chart-card">
      <div className="chart-card__head">
        <span className="chart-card__title">Teilbudgets</span>
        <span className="muted small">dein Anteil, inkl. gebuchter Tage</span>
      </div>
      {subs.map((s) => {
        const name = s.kind === 'place'
          ? data.places.find((p) => p.id === s.id)?.name ?? 'Ort'
          : `${data.categoryById.get(s.id)?.emoji ?? ''} ${shortCategoryName(data.categoryById.get(s.id))}`;
        const pct = s.spent / s.budget;
        return (
          <button key={`${s.kind}:${s.id}`} className="sub-budget" onClick={() => navigate(s.kind === 'place' ? `/tage?ort=${s.id}` : `/tage?kat=${s.id}`)}>
            <span className="sub-budget__head">
              <span>{name}</span>
              <span className={pct >= 1 ? 'neg' : ''}>{formatEurWhole(s.spent)} von {formatEurWhole(s.budget)}</span>
            </span>
            <span className="sub-budget__track">
              <span className={pct >= 1 ? 'sub-budget__fill--over' : pct >= 0.9 ? 'sub-budget__fill--warn' : ''} style={{ width: `${Math.min(100, pct * 100)}%` }} />
            </span>
          </button>
        );
      })}
    </section>
  );
}

function Kpi({ label, value, sub, onClick }: { label: string; value: string; sub?: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className="kpi__label">{label}</span>
      <span className="kpi__value">{value}</span>
      {sub && <span className="kpi__sub">{sub}</span>}
    </>
  );
  return onClick ? <button className="card kpi" onClick={onClick}>{inner}</button> : <div className="card kpi">{inner}</div>;
}

/** Ring chart of the category slices (own SVG, no library). */
function Donut({ a, color }: { a: AnalysisResult; color: (id: string) => string }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 140 140" role="img" aria-label={`Ausgaben nach Kategorie, gesamt ${formatEurWhole(a.total)}`}>
        <g transform="rotate(-90 70 70)">
          {a.slices.map((s) => {
            const len = (s.eur / a.total) * c;
            const el = (
              <circle key={s.categoryId} cx="70" cy="70" r={r} fill="none" stroke={color(s.categoryId)} strokeWidth="22"
                strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} />
            );
            offset += len;
            return el;
          })}
        </g>
      </svg>
      <div className="donut__center">
        <span className="donut__total">{formatEurWhole(a.total)}</span>
        <span className="donut__avg">Ø {formatEurWhole(a.avgPerDay)} / Tag</span>
      </div>
    </div>
  );
}

/** Bars per day; orange above the daily target, petrol below, today light. */
function DayBars({ a }: { a: AnalysisResult }) {
  const max = Math.max(1, ...a.bars.map((b) => b.eur), a.targetPerDay ?? 0) * 1.08;
  const many = a.bars.length > 16;
  return (
    <div className="bars" role="img" aria-label="Ausgaben pro Tag">
      {a.targetPerDay !== undefined && <span className="bars__target" style={{ bottom: BAR_LABEL_H + (a.targetPerDay / max) * BAR_PLOT_H }} />}
      {a.bars.map((b, i) => {
        const over = a.targetPerDay !== undefined && b.eur > a.targetPerDay;
        const day = Number(b.date.slice(8));
        const showLabel = !many || i === 0 || i === a.bars.length - 1 || day % 5 === 0;
        return (
          <div key={b.date} className="bars__col" title={`${formatShortDate(b.date)}: ${formatEurWhole(b.eur)}`}>
            <span
              className={`bars__bar${b.isToday ? ' bars__bar--today' : over ? ' bars__bar--over' : ''}`}
              style={{ height: (b.eur / max) * BAR_PLOT_H }}
            />
            <span className="bars__label">{showLabel ? `${day}.` : ''}</span>
          </div>
        );
      })}
    </div>
  );
}
