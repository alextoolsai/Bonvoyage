import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { CategorySheet } from '../components/CategorySheet';
import { Icon } from '../components/Icon';
import type { TripData } from '../data/useTripData';
import type { Category } from '../lib/types';

export function Categories({ data }: { data: TripData }) {
  const navigate = useNavigate();
  // All categories, also those hidden in this trip (data.categories leaves them out).
  const all = useLiveQuery(() => db.categories.orderBy('order').toArray(), []) ?? [];
  const [edit, setEdit] = useState<Category | 'new' | null>(null);

  return (
    <div className="page page--plain">
      <div className="topbar">
        <button className="round-btn" aria-label="Zurück" onClick={() => navigate(-1)}><Icon name="back" /></button>
        <h1>Kategorien</h1>
        <span />
      </div>
      <p className="hint" style={{ margin: '0 4px 14px' }}>
        Tippe auf eine Kategorie und wähle ihr Emoji. Es erscheint in der Tagesliste, auf der Übersicht und bei jeder neuen Ausgabe.
      </p>
      <div className="card card--list">
        {all.map((c) => {
          const hidden = c.hiddenInTripIds.includes(data.trip.id);
          return (
            <button key={c.id} className="list-item cat-row" onClick={() => setEdit(c)}>
              <span className="emoji-tile" style={{ ['--c' as string]: c.color, opacity: hidden ? 0.45 : 1 }}>{c.emoji}</span>
              <span className="list-item__main" style={{ opacity: hidden ? 0.5 : 1 }}>
                {c.name}
                {hidden && <span className="row__sub" style={{ display: 'block' }}>in dieser Reise ausgeblendet</span>}
              </span>
              <span className="link">Ändern</span>
            </button>
          );
        })}
      </div>
      <button className="btn btn--light" style={{ marginTop: 14 }} onClick={() => setEdit('new')}>+ Neue Kategorie</button>
      {edit && (
        <CategorySheet
          category={edit === 'new' ? undefined : edit}
          categories={all}
          tripId={data.trip.id}
          tripBudget={edit === 'new' ? undefined : data.trip.categoryBudgets?.[edit.id]}
          onClose={() => setEdit(null)}
        />
      )}
    </div>
  );
}
