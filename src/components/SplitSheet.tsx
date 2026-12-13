import { useState } from 'react';
import { Sheet } from './Sheet';
import { Icon } from './Icon';
import { currencyDecimals, formatMinor } from '../lib/money';
import { allocateSplit } from '../lib/split';
import type { Person, Split, SplitMode } from '../lib/types';

/** Custom split: equal / percent / amounts, with people that can be left out. */
export function SplitSheet({ participants, meId, payerId, amountMinor, currency, initial, onSave, onClose }: {
  participants: Person[];
  meId: string;
  payerId: string;
  amountMinor: number;
  currency: string;
  initial: Split;
  onSave: (split: Split) => void;
  onClose: () => void;
}) {
  const dec = currencyDecimals(currency);
  const [mode, setMode] = useState<SplitMode>(initial.mode);
  const [included, setIncluded] = useState<Set<string>>(() => new Set(initial.shares.map((s) => s.personId)));
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      initial.shares.map((s) => [s.personId, initial.mode === 'amount' ? String(s.value / 10 ** dec).replace('.', ',') : initial.mode === 'pct' ? String(s.value).replace('.', ',') : '']),
    ),
  );
  const [error, setError] = useState('');
  const label = (p: Person) => (p.id === meId ? 'Ich' : p.name);
  const num = (t: string | undefined) => Number((t ?? '').trim().replace(',', '.'));
  const active = participants.filter((p) => included.has(p.id));

  function build(): Split | string {
    if (active.length === 0) return 'Mindestens eine Person muss dabei sein.';
    const old = new Map(initial.shares.map((s) => [s.personId, s.settled]));
    if (mode === 'equal') return { mode, shares: active.map((p) => ({ personId: p.id, value: 1, settled: old.get(p.id) ?? false })) };
    const shares = active.map((p) => {
      const v = num(values[p.id]);
      return { personId: p.id, value: mode === 'amount' ? Math.round(v * 10 ** dec) : v, settled: old.get(p.id) ?? false };
    });
    if (shares.some((s) => !Number.isFinite(s.value) || s.value < 0)) return 'Bitte nur Zahlen eingeben.';
    const sum = shares.reduce((a, s) => a + s.value, 0);
    if (mode === 'pct' && Math.abs(sum - 100) > 0.001) return `Die Prozente ergeben ${String(Math.round(sum * 100) / 100).replace('.', ',')} % statt 100 %.`;
    if (mode === 'amount' && sum !== amountMinor) return `Die Beträge ergeben ${formatMinor(sum, currency)} statt ${formatMinor(amountMinor, currency)}.`;
    return { mode, shares };
  }

  const preview = (() => {
    const b = build();
    if (typeof b === 'string' || amountMinor <= 0) return null;
    return allocateSplit(amountMinor, b, payerId);
  })();

  function fillEven(m: SplitMode) {
    if (active.length === 0) return;
    if (m === 'pct') {
      const base = Math.floor((100 / active.length) * 100) / 100;
      setValues(Object.fromEntries(active.map((p, i) => [p.id, String(i === 0 ? Math.round((100 - base * (active.length - 1)) * 100) / 100 : base).replace('.', ',')])));
    } else if (m === 'amount') {
      const alloc = allocateSplit(amountMinor, { mode: 'equal', shares: active.map((p) => ({ personId: p.id, value: 1, settled: false })) }, payerId);
      setValues(Object.fromEntries(active.map((p) => [p.id, String((alloc.get(p.id) ?? 0) / 10 ** dec).replace('.', ',')])));
    }
  }

  return (
    <Sheet title="Aufteilung anpassen" onClose={onClose}>
      <span className="seg seg--wide" style={{ marginBottom: 14 }}>
        {([['equal', 'Gleich'], ['pct', 'Prozent'], ['amount', 'Beträge']] as const).map(([m, l]) => (
          <button key={m} aria-pressed={mode === m} onClick={() => { setMode(m); setError(''); if (m !== mode) fillEven(m); }}>{l}</button>
        ))}
      </span>
      <div className="card card--list">
        {participants.map((p) => {
          const on = included.has(p.id);
          return (
            <div key={p.id} className="list-item split-row">
              <button
                className={`check${on ? ' check--on' : ''}`}
                role="checkbox"
                aria-checked={on}
                aria-label={`${label(p)} beteiligt`}
                onClick={() => {
                  const next = new Set(included);
                  if (on) next.delete(p.id);
                  else next.add(p.id);
                  setIncluded(next);
                  setError('');
                }}
              >
                {on && <Icon name="check" />}
              </button>
              <span className="list-item__main">{label(p)}</span>
              {on && mode !== 'equal' && (
                <span className="split-row__input">
                  <input
                    className="input"
                    inputMode="decimal"
                    value={values[p.id] ?? ''}
                    aria-label={`Anteil von ${label(p)}`}
                    onChange={(e) => { setValues({ ...values, [p.id]: e.target.value }); setError(''); }}
                  />
                  <span>{mode === 'pct' ? '%' : currency}</span>
                </span>
              )}
              {on && mode === 'equal' && preview && <span className="list-item__value">{formatMinor(preview.get(p.id) ?? 0, currency)}</span>}
              {!on && <span className="list-item__value muted">nicht dabei</span>}
            </div>
          );
        })}
      </div>
      {mode !== 'equal' && preview && (
        <p className="hint" style={{ margin: '8px 4px 0' }}>
          {active.map((p) => `${label(p)} ${formatMinor(preview.get(p.id) ?? 0, currency)}`).join(' · ')}
        </p>
      )}
      {error && <p className="error" style={{ marginTop: 10 }}>{error}</p>}
      <button
        className="btn"
        style={{ marginTop: 14 }}
        onClick={() => {
          const b = build();
          if (typeof b === 'string') return setError(b);
          onSave(b);
        }}
      >
        Übernehmen
      </button>
    </Sheet>
  );
}

