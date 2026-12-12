import { useEffect, useState } from 'react';
import type { TripData } from '../data/useTripData';
import { expenseEur, myEur } from '../lib/derive';
import { formatEur, formatMinor } from '../lib/money';
import type { Expense } from '../lib/types';

const CONFIRM_AT_MS = 2100;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * "Bon? … Voyage!" (≈2 s): receipt jumps in, folds away, paper plane flies off,
 * then the confirmation card appears. Tapping skips straight to the confirmation.
 */
export function SaveAnimation({
  expense, data, animate, onAnother, onDayList,
}: { expense: Expense; data: TripData; animate: boolean; onAnother: () => void; onDayList: () => void }) {
  const play = animate && !prefersReducedMotion();
  const [done, setDone] = useState(!play);

  useEffect(() => {
    if (!play) return;
    navigator.vibrate?.(12);
    const t = setTimeout(() => setDone(true), CONFIRM_AT_MS);
    return () => clearTimeout(t);
  }, [play]);

  const { trip, me, categoryById } = data;
  const cat = categoryById.get(expense.categoryId);
  const total = expenseEur(expense, trip);
  const mine = myEur(expense, trip, me.id);

  return (
    <div className="bv" onClick={() => !done && setDone(true)}>
      {!done && (
        <div className="bv__stage" aria-hidden="true">
          <svg className="bv__receipt" viewBox="0 0 80 100">
            <path d="M8 4h64v88l-8-5-8 5-8-5-8 5-8-5-8 5-8-5-8 5z" fill="#fff" stroke="#111418" strokeWidth="3" strokeLinejoin="round" />
            <path d="M20 24h40M20 36h28M20 48h36M20 66h16M48 66h12" stroke="#111418" strokeWidth="3" strokeLinecap="round" />
          </svg>
          <div className="bv__bon">Bon?</div>
          <div className="bv__voyage">… Voyage!</div>
          <svg className="bv__plane" viewBox="0 0 48 48">
            <path d="M4 22 44 6 34 42 22 30z" fill="#fff" stroke="#0F766E" strokeWidth="3" strokeLinejoin="round" />
            <path d="M44 6 22 30v10l6-6" fill="none" stroke="#0F766E" strokeWidth="3" strokeLinejoin="round" />
          </svg>
        </div>
      )}
      {done && (
        <div className="bv__confirm" role="status">
          <div className="bv__check">✓</div>
          <p className="muted" style={{ fontWeight: 500 }}>Gespeichert</p>
          <p className="bv__amount">{formatEur(total)}</p>
          {expense.currency !== 'EUR' && <p className="muted">{formatMinor(expense.amountMinor, expense.currency)}</p>}
          <p className="bv__cat">
            <span className="emoji-tile" style={{ ['--c' as string]: cat?.color }}>{cat?.emoji}</span>
            <span>{expense.description || cat?.name}<br /><span className="muted small">{cat?.name}</span></span>
          </p>
          <p className="bv__share">dein Anteil <strong>{formatEur(mine)}</strong></p>
          <div className="btn-row" style={{ marginTop: 18 }}>
            <button className="btn btn--light" onClick={onAnother}>Noch eine</button>
            <button className="btn" onClick={onDayList}>Zur Tagesliste</button>
          </div>
        </div>
      )}
    </div>
  );
}
