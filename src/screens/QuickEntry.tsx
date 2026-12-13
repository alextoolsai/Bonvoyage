import { useEffect, useMemo, useRef, useState } from 'react';
import { currencyName, searchCurrencies } from '../lib/currencies';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { learnRule, lookupRate, saveExpense, SETTING_ANIMATION, softDeleteExpense, updateTrip, getSetting, type RateLookup } from '../db/repo';
import type { TripData } from '../data/useTripData';
import { Icon } from '../components/Icon';
import { Keypad } from '../components/Keypad';
import { Sheet } from '../components/Sheet';
import { SaveAnimation } from '../components/SaveAnimation';
import { SplitSheet } from '../components/SplitSheet';
import { AtmSheet } from '../components/AtmSheet';
import { CategorySheet } from '../components/CategorySheet';
import { PlaceSharesSheet } from '../components/PlaceSharesSheet';
import { ACCOMMODATION_CATEGORY_ID, OTHER_CATEGORY_ID, suggestCategory } from '../lib/categories';
import { unitLabel } from '../lib/periods';
import { addDays, formatRelativeDay, formatShortDate, isValidISODate, todayISO } from '../lib/dates';
import { applyKey, currencyDecimals, formatEur, formatInput, formatMinor, formatRate, inputToMinor, minorToInput, parseRate, toEurCents } from '../lib/money';
import { placeForDate } from '../lib/places';
import { assignmentFields, assignmentOf, type Assignment } from '../lib/assignment';
import { ModeIcons } from '../components/LegSheet';
import { isEqualSplitOf, myShareMinor, splitEqual, splitOnlyMe } from '../lib/split';
import type { BudgetMode, CategorySource, Expense, ISODate, PaymentMethod, Split } from '../lib/types';

type SplitChoice = 'me' | 'equal' | 'custom';
type SheetName = 'currency' | 'date' | 'rate' | 'category' | 'newCategory' | 'assign' | 'placeShares' | 'split' | 'atm' | null;

interface RateState {
  rate: number;
  rateDate: ISODate;
  provisional: boolean;
  manual: boolean;
}

/** Route wrapper: loads the expense in edit mode, then renders the form. */
export function QuickEntry({ data }: { data: TripData }) {
  const { id } = useParams();
  const existing = useLiveQuery(async () => (id ? ((await db.expenses.get(id)) ?? null) : null), [id]);
  if (id && existing === undefined) return null; // loading
  if (id && existing === null) return <div className="page page--plain"><p className="empty">Diese Ausgabe gibt es nicht mehr.</p></div>;
  return <ExpenseForm key={id ?? 'new'} data={data} existing={existing ?? undefined} />;
}

function ExpenseForm({ data, existing }: { data: TripData; existing?: Expense }) {
  const navigate = useNavigate();
  const { trip, places, routes, participants, me, categories, categoryById } = data;
  const rules = useLiveQuery(() => db.learnedRules.toArray(), []) ?? [];
  const today = todayISO();

  const existingDaily = existing?.period && existing.period.days > 1 && existing.period.mode === 'daily' ? existing.period.days : 1;
  // In "per day" mode the amount field holds the daily rate; the stored amountMinor is always the total.
  const [input, setInput] = useState(existing ? minorToInput(Math.round(existing.amountMinor / existingDaily), existing.currency) : '');
  const [periodOn, setPeriodOn] = useState(!!existing?.period && existing.period.days > 1);
  const [periodMode, setPeriodMode] = useState<BudgetMode>(existing?.period?.mode ?? 'total');
  const [periodStart, setPeriodStart] = useState<ISODate | null>(existing?.period?.start ?? null);
  const [periodDays, setPeriodDays] = useState(String(existing?.period?.days ?? 7));
  const [currency, setCurrency] = useState(existing?.currency ?? trip.currencies[0] ?? 'EUR');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [descTouched, setDescTouched] = useState(false);
  const [manualCat, setManualCat] = useState<string | null>(existing?.categorySource === 'manual' ? existing.categoryId : null);
  const [date, setDate] = useState<ISODate>(existing?.date ?? today);
  const [payerId, setPayerId] = useState(existing?.payerId ?? me.id);
  const [splitChoice, setSplitChoice] = useState<SplitChoice>(() => (existing ? choiceOf(existing.split) : 'me'));
  const [splitTouched, setSplitTouched] = useState(!!existing);
  const [customSplit, setCustomSplit] = useState<Split | null>(null);
  const [payment, setPayment] = useState<PaymentMethod>(existing?.paymentMethod ?? 'cash');
  const [prepaidChoice, setIsPrepaid] = useState<boolean | null>(existing ? existing.isPrepaid : null);
  // New receipts dated before the trip count as prepaid unless changed by hand.
  const isPrepaid = prepaidChoice ?? date < trip.startDate;
  const [isPrivate, setIsPrivate] = useState(existing?.isPrivate ?? false);
  const [note, setNote] = useState(existing?.note ?? '');
  const [assignment, setAssignment] = useState<Assignment>(() => (existing ? assignmentOf(existing) : { kind: 'auto' }));
  const [showNote, setShowNote] = useState(!!existing?.note);
  const [rate, setRate] = useState<RateState | null>(
    existing ? { rate: existing.rate, rateDate: existing.date, provisional: existing.rateIsProvisional, manual: existing.rateIsManual } : null,
  );
  const [rateLoading, setRateLoading] = useState(false);
  const [sheet, setSheet] = useState<SheetName>(null);
  const [typing, setTyping] = useState(false);
  // The keypad only shows while the amount is being edited. New expenses start there (fastest path).
  const [amountActive, setAmountActive] = useState(!existing);
  const [saved, setSaved] = useState<Expense | null>(null);
  const [animate, setAnimate] = useState(true);

  function choiceOf(split: Split): SplitChoice {
    if (isEqualSplitOf(split, [me.id])) return 'me';
    if (isEqualSplitOf(split, participants.map((p) => p.id))) return 'equal';
    return 'custom';
  }

  useEffect(() => {
    void getSetting(SETTING_ANIMATION, true).then(setAnimate);
  }, []);

  // ----- category -----
  const suggestion = useMemo(() => suggestCategory(description, categories, rules), [description, categories, rules]);
  let categoryId: string;
  let categorySource: CategorySource;
  if (manualCat) {
    categoryId = manualCat;
    categorySource = 'manual';
  } else if (existing && !descTouched) {
    categoryId = existing.categoryId;
    categorySource = existing.categorySource;
  } else {
    categoryId = suggestion?.categoryId ?? OTHER_CATEGORY_ID;
    categorySource = suggestion?.source ?? 'auto';
  }
  const category = categoryById.get(categoryId);

  // ----- split default from category / trip -----
  const multi = participants.length > 1;
  const effectiveSplit: SplitChoice = !multi
    ? 'me'
    : splitTouched
      ? splitChoice
      : (category?.defaultSplit ?? trip.defaultSplit ?? 'me');

  // ----- exchange rate -----
  // In edit mode the stored rate is kept on first render; it is only looked up again
  // when currency or date change, or when it was provisional.
  const keepStoredRate = useRef(!!existing && !existing.rateIsProvisional);
  useEffect(() => {
    if (keepStoredRate.current) {
      keepStoredRate.current = false;
      return;
    }
    if (rate?.manual) return;
    let cancelled = false;
    setRateLoading(true);
    void lookupRate(currency, date).then((r: RateLookup | undefined) => {
      if (cancelled) return;
      setRateLoading(false);
      setRate(r ? { rate: r.rate, rateDate: r.rateDate, provisional: r.provisional, manual: false } : null);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currency, date, rate?.manual]);

  const enteredMinor = inputToMinor(input, currency);
  const daysNum = Math.floor(Number(periodDays));
  const periodValid = periodOn && Number.isFinite(daysNum) && daysNum >= 2 && daysNum <= 366;
  const amountMinor = periodValid && periodMode === 'daily' ? enteredMinor * daysNum : enteredMinor;
  const effPeriodStart = periodStart ?? date;
  const eurCents = rate ? toEurCents(enteredMinor, currency, rate.rate, payment, trip.cardFeePct) : NaN;
  const place = placeForDate(places, date);
  const assignedRoute = assignment.kind === 'route' ? routes.find((r) => r.key === assignment.key) : undefined;
  const assignmentLabel = (() => {
    switch (assignment.kind) {
      case 'auto':
        return place ? `${place.name} (nach Datum)` : 'Automatisch';
      case 'place':
        return places.find((p) => p.id === assignment.placeId)?.name ?? 'Ort gelöscht';
      case 'route':
        return assignedRoute ? `${assignedRoute.from.name} → ${assignedRoute.to.name}` : 'Strecke';
      case 'custom':
        return assignment.shares.map((x) => `${places.find((p) => p.id === x.placeId)?.name ?? '?'} ${Math.round(x.pct)} %`).join(' · ');
    }
  })();

  const payerName = (id: string) => (id === me.id ? 'Ich' : (participants.find((p) => p.id === id)?.name ?? '?'));
  const others = participants.filter((p) => p.id !== me.id);

  /** Short label of a custom split, e.g. "70/30" for two people. */
  function customLabel(): string {
    const sp = buildSplit();
    if (sp.shares.length === 1) return sp.shares[0]!.personId === me.id ? 'Nur ich' : 'Andere';
    if (sp.shares.length === 2 && amountMinor > 0) {
      const mine = sp.shares.find((x) => x.personId === me.id);
      if (mine) {
        const pct = Math.round((myShareMinor({ amountMinor, split: sp, payerId }, me.id) / amountMinor) * 100);
        return `${pct}/${100 - pct}`;
      }
    }
    return 'Indiv.';
  }

  function buildSplit(): Split {
    if (effectiveSplit === 'me') return existing && choiceOf(existing.split) === 'me' ? existing.split : splitOnlyMe(me.id);
    if (effectiveSplit === 'equal') {
      return existing && choiceOf(existing.split) === 'equal' ? existing.split : splitEqual(participants.map((p) => p.id));
    }
    return customSplit ?? existing?.split ?? splitOnlyMe(me.id);
  }

  async function save() {
    if (amountMinor <= 0) return;
    if (!rate) {
      setSheet('rate');
      return;
    }
    const now = Date.now();
    const expense: Expense = {
      id: existing?.id ?? crypto.randomUUID(),
      tripId: trip.id,
      date,
      description: description.trim(),
      amountMinor,
      currency,
      rate: rate.rate,
      rateIsManual: rate.manual,
      rateIsProvisional: !rate.manual && rate.provisional,
      categoryId,
      categorySource,
      paymentMethod: payment,
      isPrepaid,
      isPrivate,
      payerId,
      split: buildSplit(),
      note: note.trim(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      createdBy: existing?.createdBy ?? me.id,
      ...assignmentFields(assignment),
      ...(periodValid ? { period: { start: effPeriodStart, days: daysNum, mode: periodMode } } : {}),
    };
    await saveExpense(expense);
    if (categorySource === 'manual' && expense.description) await learnRule(expense.description, categoryId);
    if (!trip.currencies.includes(currency) && currency !== 'EUR') await updateTrip(trip.id, { currencies: [...trip.currencies, currency] });

    if (existing) {
      goBack();
      return;
    }
    setSaved(expense);
  }

  function goBack() {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate('/', { replace: true });
  }

  function reset() {
    setSaved(null);
    setInput('');
    setDescription('');
    setDescTouched(false);
    setManualCat(null);
    setSplitTouched(false);
    setSplitChoice('me');
    setCustomSplit(null);
    setIsPrepaid(false);
    setIsPrivate(false);
    setPeriodOn(false);
    setPeriodStart(null);
    setNote('');
    setShowNote(false);
    setPayerId(me.id);
  }

  async function remove() {
    if (!existing) return;
    if (!window.confirm('Ausgabe in den Papierkorb legen? Dort kannst du sie 30 Tage lang wiederherstellen.')) return;
    await softDeleteExpense(existing.id);
    goBack();
  }

  const rateLabel = (() => {
    if (currency === 'EUR') return null;
    if (rateLoading && !rate) return 'Kurs wird geladen …';
    if (!rate) return 'Kein Kurs bekannt';
    const when = rate.manual ? 'manuell' : rate.provisional ? 'vorläufig' : rate.rateDate === today ? 'EZB, heute' : `EZB, ${formatShortDate(rate.rateDate)}`;
    return `Kurs ${formatRate(rate.rate)} (${when})`;
  })();

  if (saved) {
    return (
      <SaveAnimation
        expense={saved}
        data={data}
        animate={animate}
        onAnother={reset}
        onDayList={() => navigate('/tage', { replace: true })}
      />
    );
  }

  return (
    <div className="qe">
      <div className="topbar">
        <button className="round-btn" aria-label="Schließen" onClick={goBack}>
          <Icon name="close" />
        </button>
        <h1>{existing ? 'Ausgabe bearbeiten' : 'Neue Ausgabe'}</h1>
        {existing ? <span /> : (
          <button className="round-btn atm-btn" aria-label="Geld abgehoben" onClick={() => { setAmountActive(false); setSheet('atm'); }}>
            <span aria-hidden="true">🏧</span>
          </button>
        )}
      </div>

      <div
        className="qe__scroll"
        onPointerDown={(e) => {
          if (!(e.target as HTMLElement).closest('.qe__big')) setAmountActive(false);
        }}
      >
        <div className="qe__amount">
          <button
            className={`qe__big${input === '' ? ' qe__big--empty' : ''}${amountActive ? ' qe__big--active' : ''}`}
            aria-label="Betrag eingeben"
            aria-expanded={amountActive}
            onClick={() => setAmountActive(true)}
          >
            {formatInput(input)}
          </button>
          <button className="cur-chip" onClick={() => setSheet('currency')} aria-label={`Währung ${currency} ändern`}>
            {currency}
          </button>
        </div>
        {!amountActive && input === '' && <p className="qe__tap-hint">Betrag antippen</p>}
        <p className="qe__conv">
          {currency === 'EUR' ? (
            payment === 'card' && trip.cardFeePct > 0 ? `inkl. ${formatRate(trip.cardFeePct)} % Kartenaufschlag: ${formatEur(eurCents)}` : 'Betrag in Euro'
          ) : (
            <>
              ≈ {Number.isNaN(eurCents) ? '–' : formatEur(eurCents)} · {rateLabel}{' '}
              <button className="link" onClick={() => setSheet('rate')}>ändern</button>
            </>
          )}
        </p>

        <input
          className="input qe__desc"
          placeholder="Beschreibung, z. B. Pad Thai"
          value={description}
          enterKeyHint="done"
          autoCapitalize="sentences"
          autoComplete="off"
          onChange={(e) => {
            setDescription(e.target.value);
            setDescTouched(true);
          }}
          onFocus={() => {
            setTyping(true);
            setAmountActive(false);
          }}
          onBlur={() => setTyping(false)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />

        <div className="cat-line">
          <button className="cat-chip" style={{ ['--c' as string]: category?.color }} onClick={() => setSheet('category')}>
            <span>{category?.emoji ?? '📦'}</span>
            <span>{category?.name ?? 'Sonstiges'}</span>
          </button>
          <span className="cat-line__hint">
            {categorySource === 'manual' ? 'von dir gewählt' : categorySource === 'rule' ? 'gelernt' : suggestion ? 'automatisch erkannt' : 'Vorschlag'} · antippen zum Ändern
          </span>
        </div>

        <div className="qe-card">
          <button className="qe-row" onClick={() => setSheet('date')}>
            <span className="qe-row__label">Datum</span>
            <span className="qe-row__value">{formatRelativeDay(date, today)}</span>
          </button>
          {places.length > 0 && (
            <button className="qe-row" onClick={() => setSheet('assign')}>
              <span className="qe-row__label">Ort / Strecke</span>
              <span className={`qe-row__value${assignment.kind === 'auto' ? ' qe-row__value--auto' : ''}`}>
                {assignedRoute?.leg?.modes.length ? <><ModeIcons modes={assignedRoute.leg.modes} />{' '}</> : null}
                {assignmentLabel}
              </span>
            </button>
          )}
          {multi && (
            <button
              className="qe-row"
              onClick={() => {
                const i = participants.findIndex((p) => p.id === payerId);
                setPayerId(participants[(i + 1) % participants.length]!.id);
              }}
            >
              <span className="qe-row__label">Bezahlt von</span>
              <span className="qe-row__value">{payerName(payerId)}</span>
            </button>
          )}
          {multi && (
            <div className="qe-row">
              <span className="qe-row__label">Aufteilung</span>
              <span className="seg">
                <button aria-pressed={effectiveSplit === 'me'} onClick={() => { setSplitChoice('me'); setSplitTouched(true); }}>Nur ich</button>
                <button aria-pressed={effectiveSplit === 'equal'} onClick={() => { setSplitChoice('equal'); setSplitTouched(true); }}>
                  {others.length === 1 ? '50/50' : `÷ ${participants.length}`}
                </button>
                <button aria-pressed={effectiveSplit === 'custom'} aria-label="Aufteilung anpassen" onClick={() => setSheet('split')}>
                  {effectiveSplit === 'custom' ? customLabel() : '⋯'}
                </button>
              </span>
            </div>
          )}
          <div className="qe-row">
            <span className="qe-row__label">Zahlung</span>
            <span className="seg">
              <button aria-pressed={payment === 'cash'} onClick={() => setPayment('cash')}>Bar</button>
              <button aria-pressed={payment === 'card'} onClick={() => setPayment('card')}>Karte</button>
            </span>
          </div>
        </div>

        <div className="extras">
          <button aria-pressed={isPrepaid} onClick={() => setIsPrepaid(!isPrepaid)}>{isPrepaid ? '✓ Vorab' : '+ Vorab'}</button>
          <span className="sep">·</span>
          <button aria-pressed={periodOn} onClick={() => setPeriodOn(!periodOn)}>{periodOn ? '✓ Zeitraum' : '+ Zeitraum'}</button>
          <span className="sep">·</span>
          <button aria-pressed={showNote} onClick={() => setShowNote(!showNote)}>{showNote ? '✓ Notiz' : '+ Notiz'}</button>
          <span className="sep">·</span>
          <button aria-pressed={isPrivate} onClick={() => setIsPrivate(!isPrivate)}>{isPrivate ? '✓ Privat' : '+ Privat'}</button>
        </div>
        {periodOn && (() => {
          const night = categoryId === ACCOMMODATION_CATEGORY_ID;
          const units = unitLabel(night, true);
          return (
            <div className="qe-card period-card">
              <div className="qe-row">
                <span className="qe-row__label">Betrag ist</span>
                <span className="seg">
                  <button aria-pressed={periodMode === 'total'} onClick={() => setPeriodMode('total')}>Gesamt</button>
                  <button aria-pressed={periodMode === 'daily'} onClick={() => setPeriodMode('daily')}>Pro {unitLabel(night)}</button>
                </span>
              </div>
              <div className="period-card__fields">
                <label className="field">
                  <span className="field__label">Ab</span>
                  <input className="input" type="date" value={effPeriodStart} onChange={(e) => e.target.value && setPeriodStart(e.target.value)} />
                </label>
                <label className="field">
                  <span className="field__label">{units}</span>
                  <input
                    className="input"
                    inputMode="numeric"
                    value={periodDays}
                    onChange={(e) => setPeriodDays(e.target.value.replace(/\D/g, ''))}
                    onFocus={(e) => { setTyping(true); e.target.select(); }}
                    onBlur={() => setTyping(false)}
                  />
                </label>
              </div>
              <p className="hint" style={{ margin: '0 2px 4px' }}>
                {!periodValid
                  ? `Bitte 2 bis 366 ${units} angeben.`
                  : periodMode === 'daily'
                    ? `${formatMinor(enteredMinor, currency)} × ${daysNum} ${units} = ${formatMinor(amountMinor, currency)}, verteilt ${formatShortDate(effPeriodStart)} – ${formatShortDate(addDays(effPeriodStart, daysNum - 1))}`
                    : `${formatMinor(Math.round(amountMinor / daysNum), currency)} pro ${unitLabel(night)}, verteilt ${formatShortDate(effPeriodStart)} – ${formatShortDate(addDays(effPeriodStart, daysNum - 1))}`}
              </p>
            </div>
          );
        })()}
        {showNote && (
          <textarea
            className="input"
            style={{ marginTop: 10 }}
            placeholder="Notiz"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
          />
        )}
        {existing && (
          <button className="qe__delete" onClick={remove}>
            <Icon name="trash" /> In den Papierkorb
          </button>
        )}
      </div>

      {amountActive && !typing && (
        <div className="keypad-panel">
          <Keypad allowComma={currencyDecimals(currency) > 0} onKey={(k) => setInput((s) => applyKey(s, k, currency))} />
        </div>
      )}
      {/* While the keypad is open the button only folds it away, so details can be added before saving. */}
      {amountActive && !typing ? (
        <button className="btn" disabled={amountMinor <= 0} onClick={() => setAmountActive(false)}>
          Weiter
        </button>
      ) : (
        <button className="btn" disabled={amountMinor <= 0} onClick={save} onPointerDown={(e) => typing && e.preventDefault()}>
          Speichern
        </button>
      )}

      {sheet === 'category' && (
        <Sheet title="Kategorie wählen" onClose={() => setSheet(null)}>
          <div className="cat-grid">
            {categories.map((c) => (
              <button
                key={c.id}
                className={`cat-option${c.id === categoryId ? ' cat-option--on' : ''}`}
                onClick={() => {
                  setManualCat(c.id);
                  setSheet(null);
                }}
              >
                <span className="emoji-tile" style={{ ['--c' as string]: c.color }}>{c.emoji}</span>
                {c.name}
              </button>
            ))}
            <button className="cat-option cat-option--new" onClick={() => setSheet('newCategory')}>
              <span className="emoji-tile">＋</span>
              Neue Kategorie
            </button>
          </div>
          <p className="hint" style={{ marginTop: 12 }}>Deine Wahl wird für diese Beschreibung gemerkt.</p>
        </Sheet>
      )}

      {sheet === 'newCategory' && (
        <CategorySheet
          categories={categories}
          tripId={trip.id}
          onClose={() => setSheet(null)}
          onSaved={(c) => setManualCat(c.id)}
        />
      )}

      {sheet === 'atm' && <AtmSheet trip={trip} meId={me.id} onClose={() => setSheet(null)} onSaved={() => navigate('/tage', { replace: true })} />}

      {sheet === 'split' && (
        <SplitSheet
          participants={participants}
          meId={me.id}
          payerId={payerId}
          amountMinor={amountMinor}
          currency={currency}
          initial={effectiveSplit === 'me' ? splitEqual(participants.map((p) => p.id)) : buildSplit()}
          onClose={() => setSheet(null)}
          onSave={(sp) => {
            setCustomSplit(sp);
            setSplitTouched(true);
            setSplitChoice(choiceOf(sp));
            setSheet(null);
          }}
        />
      )}

      {sheet === 'assign' && (
        <Sheet title="Ort oder Strecke zuordnen" onClose={() => setSheet(null)}>
          <div className="card card--list">
            <button className="list-item" onClick={() => { setAssignment({ kind: 'auto' }); setSheet(null); }}>
              <span className="list-item__main">
                Automatisch nach Datum
                <span className="row__sub" style={{ display: 'block' }}>{place ? `zurzeit ${place.name}` : 'kein Ort an diesem Datum'}</span>
              </span>
              {assignment.kind === 'auto' && <Icon name="check" className="chev" />}
            </button>
          </div>
          <h3 className="section-title" style={{ fontSize: 15, margin: '16px 4px 8px' }}>Ort</h3>
          <div className="card card--list">
            {places.map((p) => (
              <button key={p.id} className="list-item" onClick={() => { setAssignment({ kind: 'place', placeId: p.id }); setSheet(null); }}>
                <span className="dot" style={{ background: p.color }} />
                <span className="list-item__main">{p.name}</span>
                {assignment.kind === 'place' && assignment.placeId === p.id && <Icon name="check" className="chev" />}
              </button>
            ))}
          </div>
          {routes.length > 0 && (
            <>
              <h3 className="section-title" style={{ fontSize: 15, margin: '16px 4px 8px' }}>Strecke / Reisetag</h3>
              <div className="card card--list">
                {routes.map((r) => (
                  <button
                    key={r.key}
                    className="list-item"
                    onClick={() => { setAssignment({ kind: 'route', key: r.key, fromId: r.from.id, toId: r.to.id }); setSheet(null); }}
                  >
                    {r.leg?.modes.length ? <ModeIcons modes={r.leg.modes} /> : <span aria-hidden="true">→</span>}
                    <span className="list-item__main">
                      {r.from.name} → {r.to.name}
                      <span className="row__sub" style={{ display: 'block' }}>Reisetag {formatShortDate(r.date)} · zählt je zur Hälfte zu beiden Orten</span>
                    </span>
                    {assignment.kind === 'route' && assignment.key === r.key && <Icon name="check" className="chev" />}
                  </button>
                ))}
              </div>
            </>
          )}
          {places.length > 1 && (
            <div className="card card--list" style={{ marginTop: 16 }}>
              <button className="list-item" onClick={() => setSheet('placeShares')}>
                <span className="list-item__main">
                  Auf mehrere Orte verteilen …
                  <span className="row__sub" style={{ display: 'block' }}>
                    {assignment.kind === 'custom'
                      ? assignment.shares.map((x) => `${places.find((p) => p.id === x.placeId)?.name ?? '?'} ${String(x.pct).replace('.', ',')} %`).join(' · ')
                      : 'eigene Prozente, z. B. 70/30'}
                  </span>
                </span>
                {assignment.kind === 'custom' && <Icon name="check" className="chev" />}
              </button>
            </div>
          )}
        </Sheet>
      )}

      {sheet === 'placeShares' && (
        <PlaceSharesSheet
          places={places}
          initial={assignmentFields(assignment).placeShares ?? []}
          onClose={() => setSheet('assign')}
          onSave={(shares) => {
            setAssignment(shares.length === 1 && shares[0]!.pct === 100 ? { kind: 'place', placeId: shares[0]!.placeId } : { kind: 'custom', shares });
            setSheet(null);
          }}
        />
      )}

      {sheet === 'date' && (
        <DateSheet
          date={date}
          trip={trip}
          onPick={(d) => {
            setDate(d);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
          placeName={(d) => placeForDate(places, d)?.name}
        />
      )}

      {sheet === 'currency' && (
        <CurrencySheet
          current={currency}
          options={[...new Set([...trip.currencies, 'EUR'])]}
          onPick={(c) => {
            if (c !== currency) {
              setInput((s) => (currencyDecimals(c) === 0 ? s.split(',')[0]! : s));
              setRate((r) => (r?.manual ? null : r));
              setCurrency(c);
            }
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}

      {sheet === 'rate' && (
        <RateSheet
          currency={currency}
          rate={rate}
          onApply={(r) => {
            setRate({ rate: r, rateDate: date, provisional: false, manual: true });
            setSheet(null);
          }}
          onReset={() => {
            setRate(null);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}

function DateSheet({
  date, trip, onPick, onClose, placeName,
}: { date: ISODate; trip: TripData['trip']; onPick: (d: ISODate) => void; onClose: () => void; placeName: (d: ISODate) => string | undefined }) {
  const today = todayISO();
  const [value, setValue] = useState(date);
  const name = isValidISODate(value) ? placeName(value) : undefined;
  return (
    <Sheet title="Datum" onClose={onClose}>
      <div className="chips" style={{ margin: '0 0 12px', padding: 0 }}>
        <button className="chip" onClick={() => onPick(today)}>Heute</button>
        <button className="chip" onClick={() => onPick(addDays(today, -1))}>Gestern</button>
        <button className="chip" onClick={() => onPick(addDays(today, -2))}>Vorgestern</button>
      </div>
      <label className="field">
        <span className="field__label">Anderes Datum</span>
        <input className="input" type="date" value={value} onChange={(e) => setValue(e.target.value)} />
      </label>
      <p className="hint">
        Ort nach Datum: <strong>{name ?? 'keiner'}</strong>. Eine feste Zuordnung wählst du unter „Ort / Strecke“.
        {isValidISODate(value) && (value < trip.startDate || value > trip.endDate) && ' Das Datum liegt außerhalb der Reise – für Vorab-Kosten ist das in Ordnung.'}
      </p>
      <button className="btn" disabled={!isValidISODate(value)} onClick={() => onPick(value)}>Übernehmen</button>
    </Sheet>
  );
}

function CurrencySheet({ current, options, onPick, onClose }: { current: string; options: string[]; onPick: (c: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const hits = query.trim() ? searchCurrencies(query).filter((c) => !options.includes(c.code)) : [];
  const row = (code: string, name: string) => (
    <button key={code} className="list-item" onClick={() => onPick(code)}>
      <span className="cur-code">{code}</span>
      <span className="list-item__main">{name}</span>
      {code === current && <Icon name="check" className="chev" />}
    </button>
  );
  return (
    <Sheet title="Währung" onClose={onClose}>
      <div className="card card--list">{options.map((c) => row(c, currencyName(c)))}</div>
      <label className="field" style={{ marginTop: 14 }}>
        <span className="field__label">Andere Währung suchen</span>
        <input className="input" placeholder="z. B. Dong, Dollar oder VND" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {hits.length > 0 && <div className="card card--list">{hits.slice(0, 8).map((c) => row(c.code, c.name))}</div>}
      {query.trim() && hits.length === 0 && <p className="hint">Keine Währung gefunden.</p>}
    </Sheet>
  );
}

function RateSheet({
  currency, rate, onApply, onReset, onClose,
}: { currency: string; rate: RateState | null; onApply: (r: number) => void; onReset: () => void; onClose: () => void }) {
  const [text, setText] = useState(rate ? formatRate(rate.rate).replace(/\./g, '') : '');
  const parsed = parseRate(text);
  return (
    <Sheet title="Wechselkurs" onClose={onClose}>
      <p className="hint">
        Wie viele {currency} bekommst du für 1 €? Nutze das z. B. für den Kurs der Wechselstube oder den Kurs auf deiner Kartenabrechnung.
      </p>
      <label className="field">
        <span className="field__label">1 € = … {currency}</span>
        <input className="input" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()} autoFocus />
      </label>
      <button className="btn" disabled={Number.isNaN(parsed)} onClick={() => onApply(parsed)}>Kurs übernehmen</button>
      {rate?.manual && (
        <button className="btn btn--light" onClick={onReset}>Wieder EZB-Kurs verwenden</button>
      )}
    </Sheet>
  );
}
