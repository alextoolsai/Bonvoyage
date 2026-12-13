import { describe, expect, it } from 'vitest';
import { currencyName, searchCurrencies } from './currencies';

describe('currencies', () => {
  it('names known currencies in German', () => {
    expect(currencyName('THB')).toBe('Thailändischer Baht');
    expect(currencyName('XYZ')).toBe('XYZ');
  });
  it('finds currencies by code or name', () => {
    expect(searchCurrencies('baht').map((c) => c.code)).toEqual(['THB']);
    expect(searchCurrencies('thb')[0]?.code).toBe('THB');
    expect(searchCurrencies('dollar').map((c) => c.code)).toContain('SGD');
    expect(searchCurrencies('').length).toBeGreaterThan(30);
  });
});
