import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { purgeExpense, restoreExpense } from '../db/repo';
import { Icon } from '../components/Icon';
import type { TripData } from '../data/useTripData';
import { formatShortDate } from '../lib/dates';
import { formatMinor } from '../lib/money';

export function Trash({ data }: { data: TripData }) {
  const navigate = useNavigate();
  const deleted = useLiveQuery(() => db.expenses.where('deletedAt').above(0).reverse().sortBy('deletedAt'), []) ?? [];

  return (
    <div className="page page--plain">
      <div className="topbar">
        <button className="round-btn" aria-label="Zurück" onClick={() => navigate(-1)}><Icon name="back" /></button>
        <h1>Papierkorb</h1>
        <span />
      </div>
      <p className="hint">Gelöschte Ausgaben bleiben 30 Tage hier und werden danach endgültig entfernt.</p>
      <div className="card card--list">
        {deleted.length === 0 && <p className="empty">Der Papierkorb ist leer.</p>}
        {deleted.map((e) => {
          const cat = data.categoryById.get(e.categoryId);
          const daysLeft = Math.max(0, 30 - Math.floor((Date.now() - (e.deletedAt ?? 0)) / 86_400_000));
          return (
            <div key={e.id} className="row">
              <span className="emoji-tile" style={{ ['--c' as string]: cat?.color }}>{cat?.emoji}</span>
              <span className="row__main">
                <span className="row__title" style={{ display: 'block' }}>{e.description || cat?.name}</span>
                <span className="row__sub" style={{ display: 'block' }}>
                  {formatShortDate(e.date)} · {formatMinor(e.amountMinor, e.currency)} · noch {daysLeft} T.
                </span>
              </span>
              <span style={{ display: 'flex', gap: 14 }}>
                <button className="link" onClick={() => restoreExpense(e.id)}>Zurück</button>
                <button
                  aria-label="Endgültig löschen"
                  style={{ color: 'var(--danger)', minWidth: 32, minHeight: 44 }}
                  onClick={() => window.confirm('Endgültig löschen? Das lässt sich nicht rückgängig machen.') && purgeExpense(e.id)}
                >
                  <Icon name="trash" className="icon-20" />
                </button>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
