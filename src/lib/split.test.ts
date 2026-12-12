import { describe, expect, it } from 'vitest';
import { allocateSplit, isEqualSplitOf, myShareMinor, myShareRatio, splitEqual, splitOnlyMe } from './split';
import type { Split } from './types';

const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);

describe('allocateSplit', () => {
  it('splits equally with exact sum, remainder to payer', () => {
    const m = allocateSplit(1001, splitEqual(['a', 'b']), 'b');
    expect(m.get('a')).toBe(500);
    expect(m.get('b')).toBe(501);
    expect(sum(m)).toBe(1001);
  });
  it('three people', () => {
    const m = allocateSplit(100, splitEqual(['a', 'b', 'c']), 'a');
    expect([m.get('a'), m.get('b'), m.get('c')]).toEqual([34, 33, 33]);
  });
  it('remainder goes to first share if payer does not participate', () => {
    const m = allocateSplit(101, splitEqual(['a', 'b']), 'x');
    expect(m.get('a')).toBe(51);
    expect(sum(m)).toBe(101);
  });
  it('percent split', () => {
    const split: Split = { mode: 'pct', shares: [{ personId: 'a', value: 70, settled: false }, { personId: 'b', value: 30, settled: false }] };
    const m = allocateSplit(999, split, 'a');
    expect(m.get('b')).toBe(299);
    expect(m.get('a')).toBe(700);
  });
  it('amount split corrects deviation at payer', () => {
    const split: Split = { mode: 'amount', shares: [{ personId: 'a', value: 300, settled: false }, { personId: 'b', value: 600, settled: false }] };
    const m = allocateSplit(1000, split, 'a');
    expect(m.get('a')).toBe(400);
    expect(sum(m)).toBe(1000);
  });
  it('handles zero weights', () => {
    const split: Split = { mode: 'pct', shares: [{ personId: 'a', value: 0, settled: false }] };
    expect(allocateSplit(500, split, 'a').get('a')).toBe(500);
  });
});

describe('my share', () => {
  it('only me', () => {
    expect(myShareMinor({ amountMinor: 900, split: splitOnlyMe('me'), payerId: 'me' }, 'me')).toBe(900);
  });
  it('50/50', () => {
    const e = { amountMinor: 90000, split: splitEqual(['me', 'b']), payerId: 'me' };
    expect(myShareMinor(e, 'me')).toBe(45000);
    expect(myShareRatio(e, 'me')).toBe(0.5);
  });
  it('not participating', () => {
    expect(myShareMinor({ amountMinor: 900, split: splitOnlyMe('b'), payerId: 'me' }, 'me')).toBe(0);
  });
  it('ratio of zero amount uses weights', () => {
    expect(myShareRatio({ amountMinor: 0, split: splitEqual(['me', 'b']), payerId: 'me' }, 'me')).toBe(0.5);
  });
  it('detects equal splits', () => {
    expect(isEqualSplitOf(splitEqual(['a', 'b']), ['b', 'a'])).toBe(true);
    expect(isEqualSplitOf(splitOnlyMe('a'), ['a', 'b'])).toBe(false);
  });
});
