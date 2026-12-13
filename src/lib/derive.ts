import { toEurCents } from './money';
import { myShareRatio } from './split';
import type { Category, Expense, Trip } from './types';

/** Full expense in EUR cents (unrounded), incl. card fee. */
export function expenseEur(expense: Expense, trip: Pick<Trip, 'cardFeePct'>): number {
  return toEurCents(expense.amountMinor, expense.currency, expense.rate, expense.paymentMethod, trip.cardFeePct);
}

/** My part of the expense in EUR cents (unrounded). */
export function myEur(expense: Expense, trip: Pick<Trip, 'cardFeePct'>, meId: string): number {
  return expenseEur(expense, trip) * myShareRatio(expense, meId);
}

/** Short category label for list rows: "Lebensmittel & Supermarkt" → "Lebensmittel". */
export function shortCategoryName(category: Pick<Category, 'name'> | undefined): string {
  if (!category) return 'Ohne Kategorie';
  if (category.name.length <= 19) return category.name;
  const [first, second] = category.name.split(' & ');
  // "Bank- & Automatengebühren": the first part is only a word stem → use the second one.
  return first!.endsWith('-') && second ? second : first!;
}

/** Sum of my EUR cents over a list of expenses (rounding happens only at display). */
export function sumMyEur(expenses: Expense[], trip: Pick<Trip, 'cardFeePct'>, meId: string): number {
  return expenses.reduce((sum, e) => sum + myEur(e, trip, meId), 0);
}
