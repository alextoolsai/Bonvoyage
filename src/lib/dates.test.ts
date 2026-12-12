import { describe, expect, it } from 'vitest';
import { addDays, daysInclusive, diffDays, formatDayHeader, formatRelativeDay, isValidISODate, toISODate } from './dates';

describe('dates', () => {
  it('adds days across months, years and DST', () => {
    expect(addDays('2027-01-31', 1)).toBe('2027-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29');
    expect(addDays('2027-01-10', -10)).toBe('2026-12-31');
  });
  it('counts days', () => {
    expect(diffDays('2027-01-08', '2027-01-16')).toBe(8);
    expect(daysInclusive('2027-01-08', '2027-01-31')).toBe(24);
  });
  it('validates', () => {
    expect(isValidISODate('2027-02-29')).toBe(false);
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('16.01.2027')).toBe(false);
  });
  it('formats headers', () => {
    expect(formatDayHeader('2027-01-16', '2027-01-16')).toBe('Heute, Sa 16. Jan');
    expect(formatDayHeader('2027-01-15', '2027-01-16')).toBe('Gestern, Fr 15. Jan');
    expect(formatDayHeader('2027-01-12', '2027-01-16')).toBe('Di 12. Jan');
    expect(formatRelativeDay('2027-01-17', '2027-01-16')).toBe('Morgen');
  });
  it('uses local date', () => {
    expect(toISODate(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  });
});
