import { useState } from 'react';
import { Sheet } from './Sheet';
import { lookupRate, saveExpense } from '../db/repo';
import { ATM_FEE_CATEGORY_ID } from '../lib/categories';
import { isValidISODate, todayISO } from '../lib/dates';
import { currencyDecimals, formatMinor } from '../lib/money';
import { splitOnlyMe } from '../lib/split';
import type { Expense, Trip } from '../lib/types';

/**
 * Cash withdrawal = transfer card → cash, not an expense.
 * Only the ATM fee is booked as an expense (category „Bank- & Automatengebühren“, paid by card).
 */
export function AtmSheet({ trip, meId, onClose, onSaved }: { trip: Trip; meId: string; onClose: () => void; onSaved: () => void }) {
  const currency = trip.currencies.find((c) => c !== 'EUR') ?? 'EUR';
  const [amount, setAmount] = useState('');
  const [fee, setFee] = useState(currency === 'THB' ? '220' : '');
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState('');
  const toMinor = (t: string) => {
    const v = Number(t.trim().replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(v) ? Math.round(v * 10 ** currencyDecimals(currency)) : NaN;
  };

  async function save() {
    const amountMinor = amount.trim() ? toMinor(amount) : 0;
    const feeMinor = toMinor(fee || '0');
    if (Number.isNaN(amountMinor) || Number.isNaN(feeMinor) || feeMinor < 0) return setError('Bitte nur Zahlen eingeben.');
    if (feeMinor === 0) return setError('Ohne Gebühr gibt es nichts zu buchen – die Abhebung selbst ist keine Ausgabe.');
    if (!isValidISODate(date)) return setError('Bitte ein Datum angeben.');
    const rate = await lookupRate(currency, date);
    if (!rate) return setError(`Kein Kurs für ${currency} bekannt – bitte später erneut versuchen.`);
    const now = Date.now();
    const expense: Expense = {
      id: crypto.randomUUID(), tripId: trip.id, date, description: 'Automatengebühr',
      amountMinor: feeMinor, currency, rate: rate.rate, rateIsManual: false, rateIsProvisional: rate.provisional,
      categoryId: ATM_FEE_CATEGORY_ID, categorySource: 'manual', paymentMethod: 'card', isPrepaid: false, isPrivate: false,
      payerId: meId, split: splitOnlyMe(meId), note: amountMinor > 0 ? `Abgehoben: ${formatMinor(amountMinor, currency)}` : '',
      createdAt: now, updatedAt: now, createdBy: meId,
    };
    await saveExpense(expense);
    onSaved();
  }

  return (
    <Sheet title="Geld abgehoben" onClose={onClose}>
      <p className="hint" style={{ margin: '0 4px 14px' }}>
        Eine Abhebung ist keine Ausgabe – das Bargeld gibst du ja erst später aus. Gebucht wird nur die Automatengebühr.
      </p>
      <label className="field">
        <span className="field__label">Abgehoben ({currency}, optional – nur als Notiz)</span>
        <input className="input" inputMode="decimal" placeholder="z. B. 10000" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <label className="field">
        <span className="field__label">Automatengebühr ({currency})</span>
        <input className="input" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} onFocus={(e) => e.target.select()} />
      </label>
      <label className="field">
        <span className="field__label">Datum</span>
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="btn" onClick={() => void save()}>Gebühr buchen</button>
    </Sheet>
  );
}
