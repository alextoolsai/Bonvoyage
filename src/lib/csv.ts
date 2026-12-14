import { assignmentOf } from './assignment';
import { expenseEur, myEur } from './derive';
import { currencyDecimals } from './money';
import { placeForDate } from './places';
import { allocateSplit } from './split';
import type { Category, Expense, Person, Place, Trip } from './types';

const SEP = ';';

/** Quotes a field for CSV if needed (separator, quote or line break). */
export function csvField(value: string): string {
  return /[;"\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Number with decimal comma and fixed decimals, no thousands separator (Excel-friendly). */
export function csvNumber(n: number, decimals = 2): string {
  return n.toFixed(decimals).replace('.', ',');
}

export interface ExportContext {
  trip: Trip;
  expenses: Expense[];
  categories: Map<string, Category>;
  persons: Person[];
  places: Place[];
  meId: string;
}

/** Text columns of an expense shared by the CSV and the Excel export. */
export function describeExpense(e: Expense, ctx: ExportContext, num: (n: number, dec: number) => string = csvNumber) {
  const { persons, places, meId } = ctx;
  const personName = (id: string) => (id === meId ? 'Ich' : persons.find((p) => p.id === id)?.name ?? '?');
  const placeName = (id: string) => places.find((p) => p.id === id)?.name ?? '?';
  const dec = currencyDecimals(e.currency);
  const alloc = allocateSplit(e.amountMinor, e.split, e.payerId);
  const split = e.split.shares.length === 1
    ? `nur ${personName(e.split.shares[0]!.personId)}`
    : e.split.shares.map((s) => `${personName(s.personId)} ${num((alloc.get(s.personId) ?? 0) / 10 ** dec, dec)}`).join(' / ');
  const a = assignmentOf(e);
  const place = a.kind === 'auto'
    ? placeForDate(places, e.period?.start ?? e.date)?.name ?? ''
    : a.kind === 'place' ? placeName(a.placeId)
    : a.kind === 'route' ? `${placeName(a.fromId)} → ${placeName(a.toId)}`
    : a.shares.map((s) => `${placeName(s.placeId)} ${s.pct} %`).join(' / ');
  const period = e.period && e.period.days > 1 ? `${e.period.days} Tage ab ${e.period.start}` : '';
  return { dec, split, place, period, payer: personName(e.payerId), category: ctx.categories.get(e.categoryId)?.name ?? '' };
}

export function sortedExpenses(expenses: Expense[]): Expense[] {
  return [...expenses].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
}

/**
 * One row per expense, for German Excel/Numbers: ";" as separator, decimal comma,
 * UTF-8 with BOM so umlauts open correctly.
 */
export function expensesToCsv(ctx: ExportContext): string {
  const { trip, meId } = ctx;
  const header = ['Datum', 'Beschreibung', 'Kategorie', 'Betrag', 'Währung', 'Kurs (pro 1 EUR)', 'Betrag EUR', 'Mein Anteil EUR', 'Zahlung', 'Vorab', 'Bezahlt von', 'Aufteilung', 'Ort', 'Zeitraum', 'Notiz'];
  const rows = sortedExpenses(ctx.expenses).map((e) => {
    const d = describeExpense(e, ctx);
    return [
      e.date, e.description, d.category, csvNumber(e.amountMinor / 10 ** d.dec, d.dec), e.currency,
      csvNumber(e.rate, 4), csvNumber(expenseEur(e, trip) / 100), csvNumber(myEur(e, trip, meId) / 100),
      e.paymentMethod === 'card' ? 'Karte' : 'bar', e.isPrepaid ? 'ja' : '', d.payer, d.split, d.place, d.period, e.note,
    ];
  });
  return '\ufeff' + [header, ...rows].map((r) => r.map(csvField).join(SEP)).join('\r\n') + '\r\n';
}

export function csvFileName(tripName: string, date: string): string {
  const slug = tripName.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'reise';
  return `bonvoyage-${slug}-${date}.csv`;
}
