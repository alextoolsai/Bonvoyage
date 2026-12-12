import { useNavigate } from 'react-router-dom';
import { myEur, shortCategoryName } from '../lib/derive';
import { formatEur, formatMinor } from '../lib/money';
import { myShareMinor } from '../lib/split';
import type { Expense } from '../lib/types';
import type { TripData } from '../data/useTripData';

export function ExpenseRow({ expense, data }: { expense: Expense; data: TripData }) {
  const navigate = useNavigate();
  const { trip, me, categoryById, persons } = data;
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

  let tag: string | undefined;
  if (shared) {
    const others = expense.split.shares.filter((s) => s.personId !== me.id);
    const pct = Math.round((mine / Math.max(1, expense.amountMinor)) * 100);
    if (iPaid && others.length === 1) {
      const otherName = persons.find((p) => p.id === others[0]!.personId)?.name ?? 'Begleitung';
      tag = `Geteilt · ${otherName} schuldet ${formatMinor(expense.amountMinor - mine, expense.currency)}`;
    } else {
      tag = `Geteilt · dein Anteil ${pct} %`;
    }
  }

  return (
    <button className="row" onClick={() => navigate(`/ausgabe/${expense.id}`)}>
      <span className="emoji-tile" style={{ ['--c' as string]: cat?.color }}>{cat?.emoji ?? '📦'}</span>
      <span className="row__main">
        <span className="row__title" style={{ display: 'block' }}>{expense.description || cat?.name}</span>
        <span className="row__sub" style={{ display: 'block' }}>{subParts.join(' · ')}</span>
        {tag && <span className="tag">{tag}</span>}
        {expense.rateIsProvisional && !expense.rateIsManual && <span className="tag tag--warn">Kurs vorläufig</span>}
      </span>
      <span className="row__right">
        <span className="row__eur" style={{ display: 'block' }}>{formatEur(myEur(expense, trip, me.id))}</span>
        {expense.currency !== 'EUR' && <span className="row__fx" style={{ display: 'block' }}>{formatMinor(mine, expense.currency)}</span>}
      </span>
    </button>
  );
}
