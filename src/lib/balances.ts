import { expenseEur } from './derive';
import { currencyDecimals } from './money';
import { allocateSplit } from './split';
import type { Expense, ISODate, Settlement, Trip } from './types';

/** One person's share of an expense that someone else paid. */
export interface OpenItem {
  expense: Expense;
  debtorId: string;
  creditorId: string;
  /** In the expense currency (minor units). */
  amountMinor: number;
  currency: string;
  /** EUR cents (unrounded), proportional to the full EUR amount incl. card fee. */
  eur: number;
  settled: boolean;
}

/** All shares of other people in expenses, i.e. who owes whom for which expense. */
export function openItems(expenses: Expense[], trip: Pick<Trip, 'cardFeePct'>): OpenItem[] {
  const items: OpenItem[] = [];
  for (const e of expenses) {
    if (e.amountMinor <= 0) continue;
    const alloc = allocateSplit(e.amountMinor, e.split, e.payerId);
    const fullEur = expenseEur(e, trip);
    for (const s of e.split.shares) {
      if (s.personId === e.payerId) continue;
      const part = alloc.get(s.personId) ?? 0;
      if (part <= 0) continue;
      items.push({
        expense: e, debtorId: s.personId, creditorId: e.payerId, amountMinor: part, currency: e.currency,
        eur: (fullEur * part) / e.amountMinor, settled: s.settled,
      });
    }
  }
  return items;
}

/** EUR cents of a settlement. */
export function settlementEur(s: Pick<Settlement, 'amountMinor' | 'currency' | 'rate'>): number {
  if (s.currency === 'EUR') return s.amountMinor;
  const major = s.amountMinor / 10 ** currencyDecimals(s.currency);
  return s.rate && s.rate > 0 ? (major / s.rate) * 100 : 0;
}

/**
 * Balance per person in EUR cents: paid − own share − settlements received + settlements paid.
 * Positive = gets money back.
 */
export function balances(expenses: Expense[], settlements: Settlement[], trip: Pick<Trip, 'cardFeePct'>, personIds: string[]): Map<string, number> {
  const bal = new Map<string, number>(personIds.map((id) => [id, 0]));
  const add = (id: string, v: number) => bal.set(id, (bal.get(id) ?? 0) + v);
  for (const e of expenses) {
    if (e.amountMinor <= 0) continue;
    const fullEur = expenseEur(e, trip);
    add(e.payerId, fullEur);
    const alloc = allocateSplit(e.amountMinor, e.split, e.payerId);
    for (const [personId, part] of alloc) add(personId, -(fullEur * part) / e.amountMinor);
  }
  for (const s of settlements) {
    const eur = settlementEur(s);
    add(s.fromPersonId, eur); // paid money to settle → owes less
    add(s.toPersonId, -eur); // received money → is owed less
  }
  return bal;
}

export interface Transfer {
  fromId: string;
  toId: string;
  /** EUR cents, rounded. */
  eur: number;
}

/** Largest debtor pays the largest creditor until all balances are (nearly) zero. */
export function suggestTransfers(bal: Map<string, number>): Transfer[] {
  const debtors = [...bal].filter(([, v]) => v < -0.5).map(([id, v]) => ({ id, v: -v }));
  const creditors = [...bal].filter(([, v]) => v > 0.5).map(([id, v]) => ({ id, v }));
  const result: Transfer[] = [];
  while (debtors.length && creditors.length) {
    debtors.sort((a, b) => b.v - a.v);
    creditors.sort((a, b) => b.v - a.v);
    const d = debtors[0]!;
    const c = creditors[0]!;
    const x = Math.min(d.v, c.v);
    const eur = Math.round(x);
    if (eur > 0) result.push({ fromId: d.id, toId: c.id, eur });
    d.v -= x;
    c.v -= x;
    if (d.v < 0.5) debtors.shift();
    if (c.v < 0.5) creditors.splice(creditors.indexOf(c), 1);
  }
  return result;
}

/** Settlement that settles exactly one open item ("Haken = beglichen"). */
export function settlementForItem(item: OpenItem, date: ISODate, now = Date.now()): Settlement {
  return {
    id: crypto.randomUUID(), tripId: item.expense.tripId, fromPersonId: item.debtorId, toPersonId: item.creditorId,
    amountMinor: item.amountMinor, currency: item.currency, rate: item.expense.rate, date, note: '',
    expenseId: item.expense.id, createdAt: now,
  };
}

/** Friendly reminder text for the share sheet. */
export function reminderText(opts: { name: string; tripName: string; eurText: string; localText?: string }): string {
  const amount = opts.localText ? `${opts.eurText} (≈ ${opts.localText})` : opts.eurText;
  return (
    `Hallo ${opts.name}, kleine Erinnerung zu unserer Reise „${opts.tripName}“: ` +
    `Laut meiner Abrechnung sind noch ${amount} offen. ` +
    `Kein Stress – gleich es einfach aus, wenn es dir passt. Danke dir! 😊`
  );
}

/** "Du zahlst Anna", "Anna zahlt dir", "Anna zahlt Ben" – the amount is shown next to it. */
export function transferSentence(fromId: string, toId: string, meId: string, name: (id: string) => string): string {
  if (fromId === meId) return `Du zahlst ${name(toId)}`;
  if (toId === meId) return `${name(fromId)} zahlt dir`;
  return `${name(fromId)} zahlt ${name(toId)}`;
}
