import { describe, expect, it } from 'vitest';
import { csvField, csvFileName, csvNumber, expensesToCsv } from './csv';
import { splitEqual } from './split';
import { exp, place, trip } from '../test/factory';
import type { Category, Person } from './types';

const categories = new Map<string, Category>([['food', { id: 'food', name: 'Restaurants & Cafés', emoji: '🍜', color: '#000', keywords: [], order: 0, hiddenInTripIds: [] }]]);
const persons: Person[] = [{ id: 'me', name: 'Ich', isMe: true }, { id: 'b', name: 'Begleitung', isMe: false }];

describe('csv helpers', () => {
  it('quotes only when needed', () => {
    expect(csvField('Pad Thai')).toBe('Pad Thai');
    expect(csvField('a;b')).toBe('"a;b"');
    expect(csvField('sagt "hi"')).toBe('"sagt ""hi"""');
  });
  it('uses decimal commas', () => {
    expect(csvNumber(12.5)).toBe('12,50');
    expect(csvNumber(36.745, 4)).toBe('36,7450');
  });
  it('builds a safe file name', () => {
    expect(csvFileName('Thailand 2027 – Süd', '2027-01-20')).toBe('bonvoyage-thailand-2027-sud-2027-01-20.csv');
  });
});

describe('expensesToCsv', () => {
  it('writes header and one row per expense for German Excel', () => {
    const csv = expensesToCsv({
      trip: trip(), categories, persons, meId: 'me',
      places: [place('Koh Chang', '2027-01-08', '2027-01-17')],
      expenses: [exp({ description: 'Dinner; Strand', amountMinor: 45000, currency: 'THB', rate: 37.5, categoryId: 'food', split: splitEqual(['me', 'b']) })],
    });
    expect(csv.startsWith('﻿Datum;Beschreibung;Kategorie')).toBe(true);
    const row = csv.split('\r\n')[1]!;
    expect(row).toBe('2027-01-10;"Dinner; Strand";Restaurants & Cafés;450,00;THB;37,5000;12,00;6,00;bar;;Ich;Ich 225,00 / Begleitung 225,00;Koh Chang;;');
  });
});
