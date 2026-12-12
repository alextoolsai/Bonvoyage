import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { setSetting, SETTING_ACTIVE_TRIP } from '../db/repo';
import { formatShortDate } from '../lib/dates';
import type { Trip } from '../lib/types';
import { Icon } from './Icon';

/** Trip name as page title with a small arrow that opens a dropdown to switch or create trips. */
export function TripSwitcher({ trip }: { trip: Trip }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trips = useLiveQuery(() => db.trips.toArray(), []) ?? [];
  const sorted = [...trips].sort((a, b) => b.startDate.localeCompare(a.startDate));

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  async function pick(t: Trip) {
    setOpen(false);
    if (t.id !== trip.id) await setSetting(SETTING_ACTIVE_TRIP, t.id);
  }

  return (
    <div className="trip-switch" ref={ref}>
      <button className="trip-switch__btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <h1 className="title">{trip.name}</h1>
        <span className={`trip-switch__arrow${open ? ' trip-switch__arrow--open' : ''}`}>
          <Icon name="chevronDown" strokeWidth={2.4} />
        </span>
      </button>
      {open && (
        <div className="trip-menu" role="menu">
          {sorted.map((t) => (
            <button key={t.id} role="menuitemradio" aria-checked={t.id === trip.id} className="trip-menu__item" onClick={() => pick(t)}>
              <span className="trip-menu__main">
                <span className="trip-menu__name">{t.name}</span>
                <span className="trip-menu__sub">
                  {formatShortDate(t.startDate)} – {formatShortDate(t.endDate, 0)}
                </span>
              </span>
              {t.id === trip.id && <Icon name="check" className="trip-menu__check" strokeWidth={2.4} />}
            </button>
          ))}
          <div className="trip-menu__sep" />
          <button role="menuitem" className="trip-menu__item trip-menu__action" onClick={() => { setOpen(false); navigate('/reise'); }}>
            Diese Reise bearbeiten
          </button>
          <button role="menuitem" className="trip-menu__item trip-menu__action" onClick={() => { setOpen(false); navigate('/reise/neu'); }}>
            + Neue Reise
          </button>
        </div>
      )}
    </div>
  );
}
