import { useNavigate } from 'react-router-dom';
import { myEur, shortCategoryName } from '../lib/derive';
import { formatEur, formatMinor } from '../lib/money';
import { myShareMinor } from '../lib/split';
import type { Expense } from '../lib/types';
import type { TripData } from '../data/useTripData';
import { assignmentOf } from '../lib/assignment';
import { ACCOMMODATION_CATEGORY_ID } from '../lib/categories';
import { formatShortDate } from '../lib/dates';
import { hasPeriod, periodEnd, portionOn, unitLabel } from '../lib/periods';
import type { ISODate } from '../lib/types';

/**
 * One expense in a list. With `date`, a period expense shows the share of that day:
 * on its booking day as a normal row, on the other period days as a grey daily share.
 */
export function ExpenseRow({ expense, data, date }: { expense: Expense; data: TripData; date?: ISODate }) {
  const navigate = useNavigate();
  const { trip, me, categoryById, persons, places, routes } = data;
  const cat = categoryById.get(expense.categoryId);
  const mine = myShareMinor(expense, me.id);
  const iPaid = expense.payerId === me.id;
  const shared = expense.split.shares.length > 1;
  const payment = expense.paymentMethod === 'card' ? 'Karte' : 'bar';

  const subParts = [shortCategoryName(cat)];
  if (expense.isPrepaid) subParts.push('Vorab');
  if (shared && iPaid) subParts.push('du hast bezahlt');
  else if (!iPaid) subParts.push(`bezahlt von ${persons.find((p) => p.id === expense.payerId)?.name ?? '?'}`);
  else subParts.push(payment);

  const assignment = assignmentOf(expense);
  let placeTag: string | undefined;
  if (assignment.kind === 'route') {
    const r = routes.find((x) => x.key === assignment.key);
    if (r) placeTag = `${r.from.name} → ${r.to.name}`;
  } else if (assignment.kind === 'place') {
    placeTag = places.find((p) => p.id === assignment.placeId)?.name;
  } else if (assignment.kind === 'custom') {
    placeTag = assignment.shares.map((x) => `${places.find((p) => p.id === x.placeId)?.name ?? '?'} ${Math.round(x.pct)} %`).join(' · ');
  }

  const period = hasPeriod(expense) ? expense.period! : undefined;
  const night = expense.categoryId === ACCOMMODATION_CATEGORY_ID;
  const portion = period && date ? portionOn(expense, date) : undefined;
  const isShareRow = !!period && !!date && date !== expense.date && !!portion;
  const fraction = portion ? portion.fraction : 1;

  let tag: string | undefined;
  if (period && !isShareRow) {
    const unit = unitLabel(night, period.days !== 1);
    tag = period.mode === 'daily'
      ? `${formatMinor(Math.round(expense.amountMinor / period.days), expense.currency)} × ${period.days} ${unit} · bis ${formatShortDate(periodEnd(expense))}`
      : `${formatMinor(expense.amountMinor, expense.currency)} für ${period.days} ${unit} · ${formatShortDate(period.start)} – ${formatShortDate(periodEnd(expense))}`;
  } else if (shared && !isShareRow) {
    const others = expense.split.shares.filter((s) => s.personId !== me.id);
    const pct = Math.round((mine / Math.max(1, expense.amountMinor)) * 100);
    if (iPaid && others.length === 1) {
      const otherName = persons.find((p) => p.id === others[0]!.personId)?.name ?? 'Begleitung';
      tag = `Geteilt · ${otherName} schuldet ${formatMinor(expense.amountMinor - mine, expense.currency)}`;
    } else {
      tag = `Geteilt · dein Anteil ${pct} %`;
    }
  }

  const title = expense.description || cat?.name || '';
  if (isShareRow && portion) {
    const shareSub = shared
      ? `Tagesanteil · dein Anteil ${Math.round((mine / Math.max(1, expense.amountMinor)) * 100)} %`
      : `Tagesanteil · ${formatMinor(Math.round(expense.amountMinor / portion.of), expense.currency)}/${unitLabel(night)}`;
    return (
      <button className="row row--share" onClick={() => navigate(`/ausgabe/${expense.id}`)}>
        <span className="emoji-tile" style={{ ['--c' as string]: cat?.color }}>{cat?.emoji ?? '📦'}</span>
        <span className="row__main">
          <span className="row__title" style={{ display: 'block' }}>{title} · {unitLabel(night)} {portion.index} von {portion.of}</span>
          <span className="row__sub" style={{ display: 'block' }}>{shareSub}</span>
        </span>
        <span className="row__right">
          <span className="row__eur" style={{ display: 'block' }}>{formatEur(myEur(expense, trip, me.id) * fraction)}</span>
          {expense.currency !== 'EUR' && <span className="row__fx" style={{ display: 'block' }}>{formatMinor(Math.round(mine * fraction), expense.currency)}</span>}
        </span>
      </button>
    );
  }
  if (period) subParts[0] = `${shortCategoryName(cat)} · ${period.days} ${unitLabel(night, true)}`;

  return (
    <button className="row" onClick={() => navigate(`/ausgabe/${expense.id}`)}>
      <span className="emoji-tile" style={{ ['--c' as string]: cat?.color }}>{cat?.emoji ?? '📦'}</span>
      <span className="row__main">
        <span className="row__title" style={{ display: 'block' }}>{title}</span>
        <span className="row__sub" style={{ display: 'block' }}>{subParts.join(' · ')}</span>
        {placeTag && <span className="tag tag--place">📍 {placeTag}</span>}{' '}
        {tag && <span className="tag">{tag}</span>}
        {expense.rateIsProvisional && !expense.rateIsManual && <span className="tag tag--warn">Kurs vorläufig</span>}
      </span>
      <span className="row__right">
        <span className="row__eur" style={{ display: 'block' }}>{formatEur(myEur(expense, trip, me.id) * fraction)}</span>
        {expense.currency !== 'EUR' && <span className="row__fx" style={{ display: 'block' }}>{formatMinor(Math.round(mine * fraction), expense.currency)}</span>}
      </span>
    </button>
  );
}
