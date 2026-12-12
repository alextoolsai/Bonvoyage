import { describe, expect, it } from 'vitest';
import { isRateFinal, parseRateResponse, rateQueryDate } from './rates';

describe('rates', () => {
  it('parses the Frankfurter response', () => {
    expect(parseRateResponse([{ date: '2026-12-04', base: 'EUR', quote: 'THB', rate: 36.783 }], 'THB')).toEqual({ rate: 36.783, rateDate: '2026-12-04' });
    expect(() => parseRateResponse({ error: 'x' }, 'THB')).toThrow();
    expect(() => parseRateResponse([{ date: '2026-12-04', quote: 'USD', rate: 1.1 }], 'THB')).toThrow();
  });
  it('decides finality', () => {
    expect(isRateFinal('2026-12-11', '2026-12-11', '2026-12-12')).toBe(true);
    expect(isRateFinal('2026-12-12', '2026-12-11', '2026-12-12')).toBe(false);
    expect(isRateFinal('2026-12-06', '2026-12-04', '2026-12-12')).toBe(true);
  });
  it('never asks for future dates', () => {
    expect(rateQueryDate('2027-01-20', '2026-12-12')).toBe('2026-12-12');
    expect(rateQueryDate('2026-12-01', '2026-12-12')).toBe('2026-12-01');
  });
});
