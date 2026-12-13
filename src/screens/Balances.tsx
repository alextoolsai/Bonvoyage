import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import type { TripData } from '../data/useTripData';
import { addSettlement, deleteSettlement, lookupRate, settleItem, unsettleItem } from '../db/repo';
import { balances, openItems, reminderText, settlementEur, suggestTransfers, transferSentence, type OpenItem, type Transfer } from '../lib/balances';
import { formatShortDate, isValidISODate, todayISO } from '../lib/dates';
import { currencyDecimals, formatEur, formatMinor } from '../lib/money';
import type { ISODate, Person } from '../lib/types';

export function Balances({ data }: { data: TripData }) {
  const navigate = useNavigate();
  const { trip, participants, me, expenses, settlements, categoryById } = data;
  const [showSettle, setShowSettle] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [showItems, setShowItems] = useState(false);
  const today = todayISO();

  if (participants.length < 2) {
    return (
      <div className="page">
        <header className="page-head"><h1 className="title">Salden</h1></header>
        <div className="card empty">
          <span className="empty__emoji">🤝</span>
          Du reist allein – hier gibt es nichts aufzuteilen.
          <br />
          <button className="link" style={{ marginTop: 10 }} onClick={() => navigate('/reise')}>Mitreisende Person hinzufügen</button>
        </div>
      </div>
    );
  }

  const name = (id: string) => (id === me.id ? 'Du' : participants.find((p) => p.id === id)?.name ?? '?');
  const others = participants.filter((p) => !p.isMe);
  const bal = balances(expenses, settlements, trip, participants.map((p) => p.id));
  const mine = bal.get(me.id) ?? 0;
  const transfers = suggestTransfers(bal);
  const items = openItems(expenses, trip)
    .filter((i) => i.debtorId === me.id || i.creditorId === me.id)
    .sort((a, b) => b.expense.date.localeCompare(a.expense.date) || b.expense.createdAt - a.expense.createdAt);
  const manual = settlements.filter((s) => !s.expenseId).sort((a, b) => b.date.localeCompare(a.date));

  const localCurrency = trip.currencies.find((c) => c !== 'EUR');
  const lastRate = localCurrency
    ? [...expenses].filter((e) => e.currency === localCurrency).sort((a, b) => b.date.localeCompare(a.date))[0]?.rate
    : undefined;
  const asLocal = (eurCents: number) =>
    localCurrency && lastRate ? `${new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(Math.round((Math.abs(eurCents) / 100) * lastRate))} ${localCurrency}` : undefined;

  const counterpart = others.length === 1 ? others[0]! : undefined;
  let heroLabel: string;
  if (Math.abs(mine) < 0.5) heroLabel = 'Alles ausgeglichen';
  else if (counterpart) heroLabel = mine > 0 ? `${counterpart.name} schuldet dir` : `Du schuldest ${counterpart.name}`;
  else heroLabel = mine > 0 ? 'Du bekommst insgesamt' : 'Du schuldest insgesamt';

  async function remind(person: Person, eur: number) {
    const text = reminderText({ name: person.name, tripName: trip.name, eurText: formatEur(eur), localText: asLocal(eur) });
    setShareMsg(null);
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setShareMsg('Text kopiert – füge ihn in WhatsApp oder iMessage ein.');
      }
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') setShareMsg('Teilen hat nicht geklappt.');
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{trip.name} · {participants.length} Personen</p>
          <h1 className="title">Salden</h1>
        </div>
      </header>

      <section className="hero balance-hero">
        <div className="balance-hero__top">
          {counterpart && <span className="avatar" aria-hidden="true">{counterpart.name.slice(0, 1).toUpperCase()}</span>}
          <div>
            <p className="hero__label">{heroLabel}</p>
            {Math.abs(mine) >= 0.5 && (
              <div className="hero__amount" style={{ margin: '4px 0 0' }}>
                <span className="hero__big">{formatEur(Math.abs(mine))}</span>
                {asLocal(mine) && <span className="hero__sub">≈ {asLocal(mine)}</span>}
              </div>
            )}
          </div>
        </div>
      </section>

      <h2 className="section-title">
        <span>So gleicht ihr aus</span>
        <button className="link" style={{ fontSize: 16, padding: '6px 0' }} onClick={() => setShowSettle(true)}>+ Zahlung</button>
      </h2>
      <div className="card card--list">
        {transfers.length === 0 && <p className="empty">Alles ausgeglichen – niemand schuldet jemandem etwas. 🎉</p>}
        {transfers.map((t) => (
          <TransferRow
            key={`${t.fromId}>${t.toId}`}
            t={t}
            text={transferSentence(t.fromId, t.toId, me.id, name)}
            local={asLocal(t.eur)}
            mine={t.fromId === me.id ? 'pay' : t.toId === me.id ? 'get' : undefined}
            onRemind={t.toId === me.id ? () => void remind(participants.find((p) => p.id === t.fromId)!, t.eur) : undefined}
            onDone={() =>
              void addSettlement({
                id: crypto.randomUUID(), tripId: trip.id, fromPersonId: t.fromId, toPersonId: t.toId, amountMinor: t.eur,
                currency: 'EUR', rate: 1, date: today, note: '', createdAt: Date.now(),
              })
            }
          />
        ))}
      </div>
      {shareMsg && <p className="hint" style={{ marginTop: 10 }}>{shareMsg}</p>}
      {participants.length > 2 && (
        <p className="hint" style={{ margin: '8px 4px 0' }}>So sind es möglichst wenige Überweisungen – nicht jede Ausgabe einzeln.</p>
      )}

      {participants.length > 2 && (
        <>
          <h2 className="section-title">Stand je Person</h2>
          <div className="card card--list">
            {participants.map((p) => {
              const v = bal.get(p.id) ?? 0;
              return (
                <div key={p.id} className="list-item">
                  <span className="list-item__main">{p.isMe ? 'Du' : p.name}</span>
                  <span className={`list-item__value ${v > 0.5 ? 'pos' : v < -0.5 ? 'neg' : ''}`}>
                    {Math.abs(v) < 0.5 ? 'ausgeglichen' : v > 0 ? `bekommt ${formatEur(v)}` : `zahlt ${formatEur(-v)}`}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}

      <button className="section-title section-toggle" aria-expanded={showItems} onClick={() => setShowItems(!showItems)}>
        <span>Einzelne Ausgaben {items.length > 0 && <span className="section-title__meta">{items.filter((i) => !i.settled).length} offen</span>}</span>
        <Icon name="chevronDown" className={`section-toggle__icon${showItems ? ' section-toggle__icon--open' : ''}`} />
      </button>
      {showItems && <div className="card card--list">
        {items.length === 0 && <p className="empty">Noch keine geteilten Ausgaben.</p>}
        {items.map((item) => (
          <ItemRow
            key={`${item.expense.id}:${item.debtorId}`}
            item={item}
            meId={me.id}
            title={item.expense.description || categoryById.get(item.expense.categoryId)?.name || 'Ausgabe'}
            payerName={name(item.creditorId)}
            debtorName={name(item.debtorId)}
            today={today}
          />
        ))}
      </div>}
      {showItems && items.length > 0 && <p className="hint" style={{ margin: '8px 4px 0' }}>Haken = diese eine Ausgabe ist beglichen.</p>}

      {manual.length > 0 && (
        <>
          <h2 className="section-title">Bereits gezahlt</h2>
          <div className="card card--list">
            {manual.map((s) => (
              <div key={s.id} className="list-item">
                <span className="list-item__main">
                  {s.fromPersonId === me.id ? `Du hast ${name(s.toPersonId)} gezahlt` : s.toPersonId === me.id ? `${name(s.fromPersonId)} hat dir gezahlt` : `${name(s.fromPersonId)} hat ${name(s.toPersonId)} gezahlt`}
                  <span className="row__sub" style={{ display: 'block' }}>{formatShortDate(s.date)}{s.note ? ` · ${s.note}` : ''}</span>
                </span>
                <span className="list-item__value">
                  {s.currency === 'EUR' ? formatEur(s.amountMinor) : formatMinor(s.amountMinor, s.currency)}
                  {s.currency !== 'EUR' && <span className="row__sub" style={{ display: 'block' }}>{formatEur(settlementEur(s))}</span>}
                </span>
                <button
                  className="icon-btn"
                  aria-label="Ausgleichszahlung löschen"
                  onClick={() => window.confirm('Diese Ausgleichszahlung löschen?') && void deleteSettlement(s.id)}
                >
                  <Icon name="trash" />
                </button>
              </div>
            ))}
          </div>
        </>
      )}


      {showSettle && (
        <SettleSheet
          data={data}
          initialFrom={mine > 0 && counterpart ? counterpart.id : me.id}
          initialTo={mine > 0 || !counterpart ? me.id : counterpart.id}
          initialEur={counterpart ? Math.abs(mine) : 0}
          localCurrency={localCurrency}
          onClose={() => setShowSettle(false)}
        />
      )}
    </div>
  );
}

function ItemRow({ item, meId, title, payerName, debtorName, today }: { item: OpenItem; meId: string; title: string; payerName: string; debtorName: string; today: ISODate }) {
  const iGet = item.creditorId === meId;
  const [busy, setBusy] = useState(false);
  const sub = iGet
    ? `${formatShortDate(item.expense.date)} · du hast ${item.expense.currency !== 'EUR' ? formatMinor(item.expense.amountMinor, item.expense.currency) + ' ' : ''}bezahlt`
    : `${formatShortDate(item.expense.date)} · ${payerName} hat bezahlt`;
  return (
    <div className={`row item-row${item.settled ? ' item-row--done' : ''}`}>
      <button
        className={`check${item.settled ? ' check--on' : ''}`}
        role="checkbox"
        aria-checked={item.settled}
        aria-label={`${title} beglichen`}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          if (item.settled) await unsettleItem(item);
          else await settleItem(item, today);
          setBusy(false);
        }}
      >
        {item.settled && <Icon name="check" />}
      </button>
      <span className="row__main">
        <span className="row__title" style={{ display: 'block' }}>{title}</span>
        <span className="row__sub" style={{ display: 'block' }}>{iGet ? sub : `${sub}${debtorName !== 'Du' ? ` · ${debtorName}` : ''}`}</span>
      </span>
      <span className="row__right">
        <span className={`row__eur ${iGet ? 'pos' : 'neg'}`} style={{ display: 'block' }}>{formatEur(item.eur)}</span>
        {item.currency !== 'EUR' && (
          <span className="row__fx" style={{ display: 'block' }}>
            {iGet ? 'bekommst' : 'schuldest'} {formatMinor(item.amountMinor, item.currency)}
          </span>
        )}
      </span>
    </div>
  );
}

function SettleSheet({ data, initialFrom, initialTo, initialEur, localCurrency, onClose }: {
  data: TripData; initialFrom: string; initialTo: string; initialEur: number; localCurrency?: string; onClose: () => void;
}) {
  const { trip, participants, me } = data;
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [currency, setCurrency] = useState('EUR');
  const [amount, setAmount] = useState(initialEur > 0 ? (Math.round(initialEur) / 100).toFixed(2).replace('.', ',') : '');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const label = (p: Person) => (p.id === me.id ? 'Ich' : p.name);

  async function save() {
    const t = amount.trim().replace(/\./g, '').replace(',', '.');
    const value = Number(t);
    if (!t || !Number.isFinite(value) || value <= 0) return setError('Bitte einen Betrag eingeben.');
    if (from === to) return setError('Zahler und Empfänger müssen verschieden sein.');
    if (!isValidISODate(date)) return setError('Bitte ein Datum angeben.');
    const rate = currency === 'EUR' ? { rate: 1 } : await lookupRate(currency, date);
    if (!rate) return setError(`Kein Kurs für ${currency} bekannt – bitte in EUR erfassen.`);
    await addSettlement({
      id: crypto.randomUUID(), tripId: trip.id, fromPersonId: from, toPersonId: to,
      amountMinor: Math.round(value * 10 ** currencyDecimals(currency)), currency, rate: rate.rate, date, note: note.trim(), createdAt: Date.now(),
    });
    onClose();
  }

  return (
    <Sheet title="Ausgleich erfassen" onClose={onClose}>
      <div className="field">
        <span className="field__label">Wer zahlt?</span>
        <span className="seg seg--wide">
          {participants.map((p) => <button key={p.id} aria-pressed={from === p.id} onClick={() => setFrom(p.id)}>{label(p)}</button>)}
        </span>
      </div>
      <div className="field">
        <span className="field__label">An wen?</span>
        <span className="seg seg--wide">
          {participants.map((p) => <button key={p.id} aria-pressed={to === p.id} onClick={() => setTo(p.id)}>{label(p)}</button>)}
        </span>
      </div>
      <div className="field">
        <span className="field__label">Betrag</span>
        <div className="budget-input">
          <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Betrag" />
          {localCurrency && (
            <span className="seg">
              <button aria-pressed={currency === 'EUR'} onClick={() => setCurrency('EUR')}>EUR</button>
              <button aria-pressed={currency === localCurrency} onClick={() => setCurrency(localCurrency)}>{localCurrency}</button>
            </span>
          )}
        </div>
        <p className="hint" style={{ margin: '6px 4px 0' }}>Auch Teilbeträge sind möglich.</p>
      </div>
      <label className="field">
        <span className="field__label">Datum</span>
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <label className="field">
        <span className="field__label">Notiz (optional)</span>
        <input className="input" placeholder="z. B. bar beim Abendessen" value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="btn" onClick={() => void save()}>Speichern</button>
    </Sheet>
  );
}

function TransferRow({ t, text, local, mine, onDone, onRemind }: {
  t: Transfer; text: string; local?: string; mine?: 'pay' | 'get'; onDone: () => void; onRemind?: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="transfer">
      <div className="transfer__main">
        <span className="transfer__text">{text}</span>
        <span className={`transfer__amount${mine === 'get' ? ' pos' : mine === 'pay' ? ' neg' : ''}`}>
          {formatEur(t.eur)}
          {local && <span className="row__sub" style={{ display: 'block' }}>≈ {local}</span>}
        </span>
      </div>
      <div className="transfer__actions">
        {confirm ? (
          <>
            <span className="muted small">Wurde bezahlt?</span>
            <button className="chip chip--small" onClick={() => setConfirm(false)}>Nein</button>
            <button className="chip chip--small chip--on" onClick={onDone}>Ja, erledigt</button>
          </>
        ) : (
          <>
            {onRemind && <button className="chip chip--small" onClick={onRemind}>Erinnern</button>}
            <button className="chip chip--small" onClick={() => setConfirm(true)}>Als bezahlt markieren</button>
          </>
        )}
      </div>
    </div>
  );
}
