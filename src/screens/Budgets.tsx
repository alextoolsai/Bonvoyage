import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { savePlace, updateTrip } from '../db/repo';
import type { TripData } from '../data/useTripData';
import { budgetTotal, subBudgets } from '../lib/budget';
import { daysInclusive } from '../lib/dates';
import { centsToEurText, formatEurWhole, parseEurText } from '../lib/money';
import type { BudgetMode } from '../lib/types';

/** All budgets of a trip in one place: total, per place, per category. Saved when a field is left. */
export function Budgets({ data }: { data: TripData }) {
  const navigate = useNavigate();
  const { trip, places, expenses, me, categories } = data;
  const spent = new Map(subBudgets(trip, places, expenses, me.id).map((b) => [`${b.kind}:${b.id}`, b.spent]));
  const days = daysInclusive(trip.startDate, trip.endDate);
  const total = budgetTotal(trip);
  const placeSum = places.reduce((s, p) => s + (p.budget ?? 0), 0);
  const catSum = Object.values(trip.categoryBudgets ?? {}).reduce((s, v) => s + v, 0);

  const saveCategory = (id: string, cents: number) => {
    const next = { ...(trip.categoryBudgets ?? {}) };
    if (cents > 0) next[id] = cents;
    else delete next[id];
    void updateTrip(trip.id, { categoryBudgets: next });
  };

  return (
    <div className="page page--plain">
      <div className="topbar">
        <button className="round-btn" aria-label="Zurück" onClick={() => navigate(-1)}><Icon name="back" /></button>
        <h1>Budgets</h1>
        <span />
      </div>
      <p className="hint" style={{ margin: '0 4px 4px' }}>Alle Beträge in Euro, jeweils dein Anteil. Leer lassen = kein Budget.</p>

      <h2 className="section-title">Gesamtbudget</h2>
      <div className="card card--list">
        <div className="list-item" style={{ justifyContent: 'space-between' }}>
          <MoneyInput label="Gesamtbudget" value={trip.budgetAmount} onSave={(c) => void updateTrip(trip.id, { budgetAmount: c })} />
          <span className="seg" role="group" aria-label="Budget-Art">
            {(['total', 'daily'] as BudgetMode[]).map((m) => (
              <button key={m} aria-pressed={trip.budgetMode === m} onClick={() => void updateTrip(trip.id, { budgetMode: m })}>
                {m === 'total' ? 'Gesamt' : 'Pro Tag'}
              </button>
            ))}
          </span>
        </div>
      </div>
      {total > 0 && (
        <p className="hint" style={{ margin: '8px 4px 0' }}>
          {trip.budgetMode === 'daily' ? `= ${formatEurWhole(total)} für ${days} Tage` : `≈ ${formatEurWhole(total / days)} pro Tag`}, inkl. Vorab-Kosten
        </p>
      )}

      {places.length > 0 && (
        <>
          <h2 className="section-title">
            <span>Je Ort</span>
            {placeSum > 0 && <span className="section-title__meta">zusammen {formatEurWhole(placeSum)}</span>}
          </h2>
          <div className="card card--list">
            {places.map((p) => (
              <BudgetRow
                key={p.id}
                label={<><span className="dot" style={{ background: p.color }} /> {p.name}</>}
                value={p.budget}
                spent={spent.get(`place:${p.id}`)}
                onSave={(c) => {
                  const { budget: _old, ...rest } = p;
                  void savePlace(c > 0 ? { ...rest, budget: c } : rest);
                }}
              />
            ))}
          </div>
        </>
      )}

      <h2 className="section-title">
        <span>Je Kategorie</span>
        {catSum > 0 && <span className="section-title__meta">zusammen {formatEurWhole(catSum)}</span>}
      </h2>
      <div className="card card--list">
        {categories.map((c) => (
          <BudgetRow
            key={c.id}
            label={<><span aria-hidden="true">{c.emoji}</span> {c.name}</>}
            value={trip.categoryBudgets?.[c.id]}
            spent={spent.get(`category:${c.id}`)}
            onSave={(cents) => saveCategory(c.id, cents)}
          />
        ))}
      </div>
      <p className="hint" style={{ margin: '10px 4px 0' }}>
        Ortsbudgets zählen die Tage an diesem Ort, Kategoriebudgets die ganze Reise inkl. Vorab. Überschreitungen zeigt die Übersicht an.
      </p>
    </div>
  );
}

function BudgetRow({ label, value, spent, onSave }: { label: React.ReactNode; value?: number; spent?: number; onSave: (cents: number) => void }) {
  return (
    <div className="list-item budget-row">
      <span className="list-item__main">
        <span className="budget-row__label">{label}</span>
        {value && spent !== undefined ? (
          <span className={`row__sub${spent > value ? ' budget-row__over' : ''}`} style={{ display: 'block' }}>
            {formatEurWhole(spent)} verplant · {spent > value ? `${formatEurWhole(spent - value)} drüber` : `${formatEurWhole(value - spent)} frei`}
          </span>
        ) : null}
      </span>
      <MoneyInput label={typeof label === 'string' ? label : 'Budget'} value={value} onSave={onSave} />
    </div>
  );
}

function MoneyInput({ label, value, onSave }: { label: string; value?: number; onSave: (cents: number) => void }) {
  const [text, setText] = useState(centsToEurText(value));
  const [bad, setBad] = useState(false);
  return (
    <span className="money-input">
      <input
        className={`input${bad ? ' input--bad' : ''}`}
        inputMode="decimal"
        placeholder="–"
        aria-label={label}
        value={text}
        onChange={(e) => { setText(e.target.value); setBad(false); }}
        onBlur={() => {
          const c = parseEurText(text);
          if (Number.isNaN(c)) return setBad(true);
          if (c !== (value ?? 0)) onSave(c);
        }}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
      />
      <span aria-hidden="true">€</span>
    </span>
  );
}
