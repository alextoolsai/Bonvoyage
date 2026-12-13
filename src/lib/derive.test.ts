import { describe, expect, it } from 'vitest';
import { expenseEur, myEur, shortCategoryName, sumMyEur } from './derive';
import { splitEqual, splitOnlyMe } from './split';
import type { Expense } from './types';

const e = (over: Partial<Expense>): Expense => ({
  id: 'x', tripId: 't', date: '2027-01-16', description: '', amountMinor: 90000, currency: 'THB', rate: 37.5,
  rateIsManual: false, rateIsProvisional: false, categoryId: 'c', categorySource: 'auto', paymentMethod: 'cash',
  isPrepaid: false, isPrivate: false, payerId: 'me', split: splitOnlyMe('me'), note: '', createdAt: 0, updatedAt: 0,
  createdBy: 'me', ...over,
});

describe('derive', () => {
  it('computes full and own EUR amounts', () => {
    const shared = e({ split: splitEqual(['me', 'b']) });
    expect(expenseEur(shared, { cardFeePct: 0 })).toBeCloseTo(2400, 9);
    expect(myEur(shared, { cardFeePct: 0 }, 'me')).toBeCloseTo(1200, 9);
    expect(myEur(shared, { cardFeePct: 0 }, 'b')).toBeCloseTo(1200, 9);
  });
  it('applies the card fee', () => {
    expect(expenseEur(e({ paymentMethod: 'card' }), { cardFeePct: 1.5 })).toBeCloseTo(2436, 9);
  });
  it('sums', () => {
    expect(sumMyEur([e({}), e({ split: splitOnlyMe('b') })], { cardFeePct: 0 }, 'me')).toBeCloseTo(2400, 9);
  });
  it('shortens long category names', () => {
    expect(shortCategoryName({ name: 'Lebensmittel & Supermarkt' })).toBe('Lebensmittel');
    expect(shortCategoryName({ name: 'Restaurants & Cafés' })).toBe('Restaurants & Cafés');
    expect(shortCategoryName({ name: 'Bank- & Automatengebühren' })).toBe('Automatengebühren');
  });
});
