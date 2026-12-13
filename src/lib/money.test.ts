import { describe, expect, it } from 'vitest';
import { applyKey, formatEur, formatInput, formatMinor, formatRate, inputToMinor, minorToInput, parseRate, toEurCents } from './money';
import { centsToEurText, parseEurText } from './money';

const type = (keys: string[], currency = 'THB') => keys.reduce((s, k) => applyKey(s, k, currency), '');

describe('keypad input', () => {
  it('builds amounts', () => {
    expect(type(['1', '5', '0', '0'])).toBe('1500');
    expect(type(['1', ',', '5'])).toBe('1,5');
    expect(type([',', '5'])).toBe('0,5');
  });
  it('limits decimals and commas', () => {
    expect(type(['1', ',', '2', '3', '4'])).toBe('1,23');
    expect(type(['1', ',', ','])).toBe('1,');
    expect(type(['1', ','], 'JPY')).toBe('1');
  });
  it('avoids leading zeros and handles backspace', () => {
    expect(type(['0', '0', '7'])).toBe('7');
    expect(type(['1', '2', 'back'])).toBe('1');
    expect(type(['back'])).toBe('');
  });
  it('limits length', () => {
    expect(type(Array(12).fill('9'))).toBe('999999999');
  });
});

describe('minor unit conversion', () => {
  it('parses input to minor units', () => {
    expect(inputToMinor('1500', 'THB')).toBe(150000);
    expect(inputToMinor('1500,5', 'THB')).toBe(150050);
    expect(inputToMinor('0,05', 'EUR')).toBe(5);
    expect(inputToMinor('1,', 'EUR')).toBe(100);
    expect(inputToMinor('', 'EUR')).toBe(0);
    expect(inputToMinor('500', 'JPY')).toBe(500);
  });
  it('round-trips', () => {
    for (const v of [150000, 150050, 5, 1, 99999]) expect(inputToMinor(minorToInput(v, 'THB'), 'THB')).toBe(v);
    expect(minorToInput(150050, 'THB')).toBe('1500,5');
    expect(minorToInput(0, 'THB')).toBe('');
  });
  it('formats typed input', () => {
    expect(formatInput('')).toBe('0');
    expect(formatInput('1500,5')).toBe('1.500,5');
    expect(formatInput('1234567')).toBe('1.234.567');
  });
});

describe('toEurCents', () => {
  it('converts with rate', () => {
    expect(toEurCents(30000, 'THB', 37.5)).toBeCloseTo(800, 9);
    expect(toEurCents(25000, 'THB', 37.5)).toBeCloseTo(666.6667, 3);
  });
  it('EUR ignores rate', () => {
    expect(toEurCents(1234, 'EUR', 37.5)).toBe(1234);
  });
  it('applies card fee only for card', () => {
    expect(toEurCents(37500, 'THB', 37.5, 'card', 2)).toBeCloseTo(1020, 9);
    expect(toEurCents(37500, 'THB', 37.5, 'cash', 2)).toBeCloseTo(1000, 9);
  });
});

describe('display formats', () => {
  it('formats euros and foreign amounts', () => {
    expect(formatEur(800)).toBe('8,00 €');
    expect(formatEur(666.67)).toBe('6,67 €');
    expect(formatEur(123456)).toBe('1.234,56 €');
    expect(formatMinor(150000, 'THB')).toBe('1.500 THB');
    expect(formatMinor(150050, 'THB')).toBe('1.500,50 THB');
  });
  it('formats and parses rates', () => {
    expect(formatRate(37.5)).toBe('37,50');
    expect(formatRate(1.0855)).toBe('1,0855');
    expect(parseRate('37,5')).toBe(37.5);
    expect(parseRate(' 36.745 ')).toBe(36.745);
    expect(parseRate('0')).toBeNaN();
    expect(parseRate('abc')).toBeNaN();
  });
});

describe('euro text input', () => {
  it('parses German euro input', () => {
    expect(parseEurText('3500')).toBe(350000);
    expect(parseEurText('1.500')).toBe(150000);
    expect(parseEurText('10,5')).toBe(1050);
    expect(parseEurText(' 99 € ')).toBe(9900);
    expect(parseEurText('')).toBe(0);
    expect(parseEurText('abc')).toBeNaN();
    expect(parseEurText('1,234')).toBeNaN();
  });
  it('formats cents back', () => {
    expect(centsToEurText(350000)).toBe('3500');
    expect(centsToEurText(1050)).toBe('10,50');
    expect(centsToEurText(0)).toBe('');
  });
});
