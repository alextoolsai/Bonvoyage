import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tripToXlsx, xlsxFileName } from './excelExport';
import { colName, excelDate, xmlEscape } from './xlsx';
import { splitEqual } from './split';
import { exp, place, trip } from '../test/factory';
import type { Category, Person } from './types';

const categories = new Map<string, Category>([['food', { id: 'food', name: 'Restaurants & Cafés', emoji: '🍜', color: '#000', keywords: [], order: 0, hiddenInTripIds: [] }]]);
const persons: Person[] = [{ id: 'me', name: 'Ich', isMe: true }, { id: 'b', name: 'Begleitung', isMe: false }];

describe('xlsx helpers', () => {
  it('names columns and dates like Excel', () => {
    expect(colName(0)).toBe('A');
    expect(colName(25)).toBe('Z');
    expect(colName(26)).toBe('AA');
    expect(excelDate('1900-03-01')).toBe(61);
    expect(excelDate('2027-01-10')).toBe(46397);
  });
  it('escapes XML and drops control characters', () => {
    expect(xmlEscape('a<b & "c"\u0001')).toBe('a&lt;b &amp; &quot;c&quot;');
  });
});

describe('tripToXlsx', () => {
  it('writes an overview and an expense sheet with sums', () => {
    const bytes = tripToXlsx({
      trip: trip(), categories, persons, meId: 'me',
      places: [place('Koh Chang', '2027-01-08', '2027-01-17')],
      expenses: [exp({ description: 'Dinner <Strand>', amountMinor: 45000, currency: 'THB', rate: 37.5, categoryId: 'food', split: splitEqual(['me', 'b']) })],
    }, '2027-01-12');
    if (process.env.XLSX_OUT) writeFileSync(process.env.XLSX_OUT, bytes);
    const text = new TextDecoder().decode(bytes);
    expect(text.startsWith('PK')).toBe(true);
    expect(text).toContain('<sheet name="Übersicht"');
    expect(text).toContain('Dinner &lt;Strand&gt;');
    expect(text).toContain('<f>SUBTOTAL(109,H2:H2)</f><v>6</v>');
    expect(text).toContain('Koh Chang');
    expect(text).toContain('<autoFilter ref="A1:O2"/>');
    expect(xlsxFileName('Thailand 2027', '2027-01-20')).toBe('bonvoyage-thailand-2027-2027-01-20.xlsx');
  });
});
