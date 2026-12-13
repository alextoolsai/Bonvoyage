import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { createTrip, deleteTrip, updateTrip } from '../db/repo';
import { Sheet } from '../components/Sheet';
import { Icon } from '../components/Icon';
import { addDays, daysInclusive, isValidISODate, todayISO } from '../lib/dates';
import { formatRate, parseRate } from '../lib/money';
import type { BudgetMode, Person, Trip } from '../lib/types';

/** "1.500" / "1500,50" → cents; "" → 0; invalid → NaN. */
function parseEurInput(text: string): number {
  const t = text.trim().replace(/\./g, '').replace(/\s|€/g, '');
  if (t === '') return 0;
  if (!/^\d+(,\d{1,2})?$/.test(t)) return NaN;
  const [i, f = ''] = t.split(',');
  return Number(i) * 100 + Number((f + '00').slice(0, 2));
}

function centsToInput(cents: number): string {
  if (!cents) return '';
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace('.', ',');
}

const CURRENCIES = ['THB', 'EUR', 'USD', 'VND', 'IDR', 'JPY', 'GBP', 'CHF', 'LKR', 'MYR', 'PHP', 'SGD'];

/** Create (no trip) or edit an existing trip. */
export function TripForm({ trip, participants, onboarding }: { trip?: Trip; participants?: Person[]; onboarding?: boolean }) {
  const navigate = useNavigate();
  const today = todayISO();
  const [name, setName] = useState(trip?.name ?? '');
  const [start, setStart] = useState(trip?.startDate ?? today);
  const [end, setEnd] = useState(trip?.endDate ?? addDays(today, 13));
  const [currency, setCurrency] = useState(trip?.currencies[0] ?? 'THB');
  const [companion, setCompanion] = useState('');
  const [names, setNames] = useState<Record<string, string>>(() => Object.fromEntries((participants ?? []).map((p) => [p.id, p.name])));
  const [fee, setFee] = useState(trip ? formatRate(trip.cardFeePct).replace(/,00$/, '') : '0');
  const [budgetMode, setBudgetMode] = useState<BudgetMode>(trip?.budgetMode ?? 'total');
  const [budget, setBudget] = useState(centsToInput(trip?.budgetAmount ?? 0));
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const expenseCount = useLiveQuery(async () => (trip ? db.expenses.where('tripId').equals(trip.id).count() : 0), [trip?.id]) ?? 0;

  const feeNum = fee.trim() === '' ? 0 : parseRate(fee) || (fee.trim() === '0' ? 0 : NaN);

  async function submit() {
    if (!name.trim()) return setError('Bitte gib der Reise einen Namen.');
    if (!isValidISODate(start) || !isValidISODate(end)) return setError('Bitte Start und Ende angeben.');
    if (end < start) return setError('Das Ende liegt vor dem Start.');
    if (Number.isNaN(feeNum) || feeNum > 20) return setError('Kartenaufschlag bitte als Zahl zwischen 0 und 20 angeben.');
    const budgetCents = parseEurInput(budget);
    if (Number.isNaN(budgetCents)) return setError('Budget bitte als Betrag in Euro angeben, z. B. 3500.');
    if (trip) {
      const currencies = [currency, ...trip.currencies.filter((c) => c !== currency)];
      await updateTrip(trip.id, { name: name.trim(), startDate: start, endDate: end, currencies, cardFeePct: feeNum, budgetMode, budgetAmount: budgetCents });
      for (const [id, n] of Object.entries(names)) if (n.trim()) await db.persons.update(id, { name: n.trim() });
      if (companion.trim()) {
        const p: Person = { id: crypto.randomUUID(), name: companion.trim(), isMe: false };
        await db.persons.add(p);
        await updateTrip(trip.id, { participantIds: [...trip.participantIds, p.id] });
      }
      navigate(-1);
    } else {
      await createTrip({ name, startDate: start, endDate: end, currency, companionName: companion, cardFeePct: feeNum, budgetMode, budgetAmount: budgetCents });
      navigate('/', { replace: true });
    }
  }

  return (
    <div className="page page--plain">
      {onboarding ? (
        <header style={{ margin: '24px 4px 22px' }}>
          <p className="eyebrow">Willkommen bei</p>
          <h1 className="title">BonVoyage</h1>
          <p className="hint" style={{ margin: '10px 0 0' }}>
            Lege deine erste Reise an. Alle Daten bleiben auf diesem iPhone – es gibt kein Konto und keinen Server.
          </p>
        </header>
      ) : (
        <div className="topbar">
          <button className="round-btn" aria-label="Zurück" onClick={() => navigate(-1)}><Icon name="back" /></button>
          <h1>{trip ? 'Reise bearbeiten' : 'Neue Reise'}</h1>
          <span />
        </div>
      )}

      <label className="field">
        <span className="field__label">Name</span>
        <input className="input" placeholder="z. B. Thailand 2027" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="field-row">
        <label className="field">
          <span className="field__label">Start</span>
          <input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="field">
          <span className="field__label">Ende</span>
          <input className="input" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      {isValidISODate(start) && isValidISODate(end) && end >= start && (
        <p className="hint" style={{ marginTop: -6 }}>{daysInclusive(start, end)} Reisetage</p>
      )}
      <label className="field">
        <span className="field__label">Währung vor Ort</span>
        <select className="input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
          {[...new Set([currency, ...CURRENCIES])].map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <div className="field">
        <span className="field__label">Budget in € (optional, dein Anteil)</span>
        <div className="budget-input">
          <input
            className="input"
            inputMode="decimal"
            placeholder={budgetMode === 'daily' ? 'z. B. 120' : 'z. B. 3500'}
            value={budget}
            aria-label="Budget in Euro"
            onChange={(e) => setBudget(e.target.value)}
          />
          <span className="seg" role="group" aria-label="Budget-Art">
            <button type="button" aria-pressed={budgetMode === 'total'} onClick={() => setBudgetMode('total')}>Gesamt</button>
            <button type="button" aria-pressed={budgetMode === 'daily'} onClick={() => setBudgetMode('daily')}>Pro Tag</button>
          </span>
        </div>
        {(() => {
          const c = parseEurInput(budget);
          if (!c || Number.isNaN(c) || !isValidISODate(start) || !isValidISODate(end) || end < start) return null;
          const days = daysInclusive(start, end);
          const fmt = (v: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(v / 100) + ' €';
          return <p className="hint" style={{ margin: '6px 4px 0' }}>{budgetMode === 'daily' ? `= ${fmt(c * days)} für ${days} Tage, inkl. Vorab-Kosten` : `≈ ${fmt(c / days)} pro Tag, inkl. Vorab-Kosten`}</p>;
        })()}
      </div>
      <label className="field">
        <span className="field__label">Kartenaufschlag in % (nur bei Kartenzahlung, optional)</span>
        <input className="input" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} />
      </label>

      {trip && participants && participants.length > 0 && (
        <div className="field">
          <span className="field__label">Teilnehmer</span>
          {participants.map((p) => (
            <input
              key={p.id}
              className="input"
              style={{ marginBottom: 8 }}
              value={names[p.id] ?? ''}
              aria-label={`Name von ${p.name}`}
              onChange={(e) => setNames({ ...names, [p.id]: e.target.value })}
            />
          ))}
        </div>
      )}
      <label className="field">
        <span className="field__label">{trip ? 'Weitere Person hinzufügen (optional)' : 'Mitreisende Person (optional)'}</span>
        <input className="input" placeholder="z. B. Begleitung" value={companion} onChange={(e) => setCompanion(e.target.value)} />
      </label>

      {error && <p className="error">{error}</p>}
      <button className="btn" onClick={submit}>{trip ? 'Speichern' : 'Reise anlegen'}</button>
      {trip && (
        <button className="btn btn--danger" style={{ marginTop: 28 }} onClick={() => setConfirmDelete(true)}>
          Reise löschen
        </button>
      )}

      {trip && confirmDelete && (
        <Sheet title="Reise wirklich löschen?" onClose={() => setConfirmDelete(false)}>
          <p className="hint">
            „{trip.name}“ wird mit {expenseCount === 1 ? '1 Ausgabe' : `${expenseCount} Ausgaben`}, allen Orten und dem Papierkorb dieser Reise
            <strong> endgültig gelöscht</strong>. Das lässt sich nicht rückgängig machen.
          </p>
          <button
            className="btn btn--danger-solid"
            onClick={async () => {
              await deleteTrip(trip.id);
              navigate('/', { replace: true });
            }}
          >
            Ja, endgültig löschen
          </button>
          <button className="btn btn--light" onClick={() => setConfirmDelete(false)}>Abbrechen</button>
        </Sheet>
      )}
    </div>
  );
}
