import { useSearchParams } from 'react-router-dom';
import { ExpenseRow } from '../components/ExpenseRow';
import type { TripData } from '../data/useTripData';
import { formatDayHeader, todayISO } from '../lib/dates';
import { sumMyEur } from '../lib/derive';
import { formatEur } from '../lib/money';
import { placeForDate, placesOnDate } from '../lib/places';
import type { Expense } from '../lib/types';

export function Days({ data }: { data: TripData }) {
  const { trip, places, expenses, me } = data;
  const [params, setParams] = useSearchParams();
  const placeFilter = params.get('ort');
  const today = todayISO();

  const filtered = placeFilter ? expenses.filter((e) => placeForDate(places, e.date)?.id === placeFilter) : expenses;
  const byDate = new Map<string, Expense[]>();
  for (const e of filtered) {
    const list = byDate.get(e.date) ?? [];
    list.push(e);
    byDate.set(e.date, list);
  }
  const dates = [...byDate.keys()].sort((a, b) => b.localeCompare(a));

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{trip.name} · {byDate.size} {byDate.size === 1 ? 'Tag' : 'Tage'} erfasst</p>
          <h1 className="title">Tage</h1>
        </div>
      </header>

      {places.length > 0 && (
        <div className="chips" role="group" aria-label="Nach Ort filtern">
          <button className={`chip${!placeFilter ? ' chip--on' : ''}`} onClick={() => setParams({})}>Alle Orte</button>
          {places.map((p) => (
            <button key={p.id} className={`chip${placeFilter === p.id ? ' chip--on' : ''}`} onClick={() => setParams({ ort: p.id })}>
              {p.name}
            </button>
          ))}
        </div>
      )}

      {dates.length === 0 && (
        <div className="card empty" style={{ marginTop: 16 }}>
          <span className="empty__emoji">🧾</span>
          Noch keine Ausgaben{placeFilter ? ' an diesem Ort' : ''}.
        </div>
      )}

      {dates.map((date) => {
        const list = byDate.get(date)!.sort((a, b) => b.createdAt - a.createdAt);
        const placeLabel = placesOnDate(places, date).map((p) => p.name).join(' → ');
        return (
          <section key={date}>
            <div className="day-head">
              <span className="day-head__date">
                {formatDayHeader(date, today)}
                {placeLabel && <span className="day-head__place"> · {placeLabel}</span>}
              </span>
              <span className="day-head__sum">{formatEur(sumMyEur(list, trip, me.id))}</span>
            </div>
            <div className="card card--list">
              {list.map((e) => <ExpenseRow key={e.id} expense={e} data={data} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}
