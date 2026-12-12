import type { Expense, Split } from './types';

/**
 * Distributes `amountMinor` over the split's shares so that the parts sum up exactly.
 * Rounding remainders go to the payer (or, if the payer has no share, to the first share).
 * Returns personId → minor units.
 */
export function allocateSplit(amountMinor: number, split: Split, payerId: string): Map<string, number> {
  const result = new Map<string, number>();
  const shares = split.shares;
  if (shares.length === 0) return result;

  if (split.mode === 'amount') {
    for (const s of shares) result.set(s.personId, Math.round(s.value));
    const diff = amountMinor - [...result.values()].reduce((a, b) => a + b, 0);
    if (diff !== 0) {
      const target = result.has(payerId) ? payerId : shares[0]!.personId;
      result.set(target, result.get(target)! + diff);
    }
    return result;
  }

  const totalWeight = shares.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  if (totalWeight <= 0) {
    // Nothing to split by: treat everything as the payer's (or first person's) part.
    const target = shares.some((s) => s.personId === payerId) ? payerId : shares[0]!.personId;
    for (const s of shares) result.set(s.personId, s.personId === target ? amountMinor : 0);
    return result;
  }

  let allocated = 0;
  for (const s of shares) {
    const part = Math.floor((amountMinor * Math.max(0, s.value)) / totalWeight);
    result.set(s.personId, part);
    allocated += part;
  }
  const remainder = amountMinor - allocated;
  if (remainder !== 0) {
    const target = result.has(payerId) ? payerId : shares[0]!.personId;
    result.set(target, result.get(target)! + remainder);
  }
  return result;
}

/** My part of the expense in minor units of its currency. 0 if I do not participate. */
export function myShareMinor(expense: Pick<Expense, 'amountMinor' | 'split' | 'payerId'>, meId: string): number {
  return allocateSplit(expense.amountMinor, expense.split, expense.payerId).get(meId) ?? 0;
}

/** My share as a fraction 0..1 (exact, from the allocation). */
export function myShareRatio(expense: Pick<Expense, 'amountMinor' | 'split' | 'payerId'>, meId: string): number {
  if (expense.amountMinor === 0) {
    const me = expense.split.shares.find((s) => s.personId === meId);
    if (!me) return 0;
    const total = expense.split.shares.reduce((a, s) => a + s.value, 0);
    return total > 0 ? me.value / total : 0;
  }
  return myShareMinor(expense, meId) / expense.amountMinor;
}

export function splitOnlyMe(meId: string): Split {
  return { mode: 'equal', shares: [{ personId: meId, value: 1, settled: false }] };
}

export function splitEqual(personIds: string[]): Split {
  return { mode: 'equal', shares: personIds.map((personId) => ({ personId, value: 1, settled: false })) };
}

/** True if the split is "equal" between exactly these people. */
export function isEqualSplitOf(split: Split, personIds: string[]): boolean {
  if (split.mode !== 'equal' || split.shares.length !== personIds.length) return false;
  const first = split.shares[0]?.value;
  return split.shares.every((s) => personIds.includes(s.personId) && s.value === first);
}
