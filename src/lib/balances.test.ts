import { describe, expect, it } from 'vitest';
import { balances, openItems, reminderText, settlementEur, settlementForItem, suggestTransfers, transferSentence } from './balances';
import { splitEqual } from './split';
import { exp, trip } from '../test/factory';
import type { Settlement } from './types';

const t = trip();
const thb = (over = {}) => exp({ currency: 'THB', rate: 37.5, ...over });

describe('openItems', () => {
  it('lists the other person’s share of what I paid and mine of what they paid', () => {
    const items = openItems([
      thb({ id: 'a', amountMinor: 1120000, split: splitEqual(['me', 'b']) }), // bungalow 11.200 THB
      thb({ id: 'b', amountMinor: 240000, payerId: 'b', split: splitEqual(['me', 'b']) }),
      thb({ id: 'c', amountMinor: 30000 }), // only me
    ], t);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ debtorId: 'b', creditorId: 'me', amountMinor: 560000 });
    expect(items[0]!.eur).toBeCloseTo(14933.33, 1);
    expect(items[1]).toMatchObject({ debtorId: 'me', creditorId: 'b', amountMinor: 120000 });
  });
  it('gives the rounding remainder to the payer', () => {
    const items = openItems([exp({ amountMinor: 1001, split: splitEqual(['me', 'b', 'c']) })], t);
    expect(items.map((i) => i.amountMinor)).toEqual([333, 333]);
  });
});

describe('balances', () => {
  const expenses = [
    thb({ amountMinor: 1120000, split: splitEqual(['me', 'b']) }),
    thb({ amountMinor: 240000, payerId: 'b', split: splitEqual(['me', 'b']) }),
  ];
  it('paid − own share; positive gets money back; sums to zero', () => {
    const bal = balances(expenses, [], t, ['me', 'b']);
    expect(bal.get('me')).toBeCloseTo(((5600 - 1200) / 37.5) * 100, 6);
    expect((bal.get('me') ?? 0) + (bal.get('b') ?? 0)).toBeCloseTo(0, 6);
  });
  it('settlements reduce the balance, also partial ones', () => {
    const s: Settlement = { id: 's', tripId: 't', fromPersonId: 'b', toPersonId: 'me', amountMinor: 5000, currency: 'EUR', date: '2027-01-12', note: '' };
    const bal = balances(expenses, [s], t, ['me', 'b']);
    expect(bal.get('me')).toBeCloseTo(((5600 - 1200) / 37.5) * 100 - 5000, 6);
  });
  it('a settled item (Haken) settles exactly its amount', () => {
    const item = openItems(expenses, t)[0]!;
    const s = settlementForItem(item, '2027-01-12');
    expect(settlementEur(s)).toBeCloseTo(item.eur, 6);
    const bal = balances(expenses, [s], t, ['me', 'b']);
    expect(bal.get('me')).toBeCloseTo(-(1200 / 37.5) * 100, 6);
  });
  it('includes the card fee proportionally', () => {
    const bal = balances([exp({ amountMinor: 10000, paymentMethod: 'card', split: splitEqual(['me', 'b']) })], [], trip({ cardFeePct: 2 }), ['me', 'b']);
    expect(bal.get('b')).toBeCloseTo(-5100, 6);
  });
});

describe('suggestTransfers', () => {
  it('largest debtor pays largest creditor until all are zero', () => {
    const r = suggestTransfers(new Map([['a', 6000], ['b', -4000], ['c', -1500], ['d', -500]]));
    expect(r).toEqual([
      { fromId: 'b', toId: 'a', eur: 4000 },
      { fromId: 'c', toId: 'a', eur: 1500 },
      { fromId: 'd', toId: 'a', eur: 500 },
    ]);
    expect(suggestTransfers(new Map([['a', 0.2], ['b', -0.2]]))).toEqual([]);
  });
});

describe('reminderText', () => {
  it('is friendly and names the amount', () => {
    const txt = reminderText({ name: 'B', tripName: 'Thailand 2027', eurText: '145,33 €', localText: '5.450 THB' });
    expect(txt).toContain('145,33 € (≈ 5.450 THB)');
    expect(txt).toContain('Hallo B');
  });
});

describe('transferSentence', () => {
  const n = (id: string) => ({ a: 'Anna', b: 'Ben' })[id] ?? '?';
  it('speaks to me directly', () => {
    expect(transferSentence('me', 'a', 'me', n)).toBe('Du zahlst Anna');
    expect(transferSentence('a', 'me', 'me', n)).toBe('Anna zahlt dir');
    expect(transferSentence('a', 'b', 'me', n)).toBe('Anna zahlt Ben');
  });
});
