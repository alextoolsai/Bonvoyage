import { describe, expect, it } from 'vitest';
import { defaultCategories, editDistance, normalizeTerm, suggestCategory } from './categories';
import { dictionarySize } from './dictionary';

const cats = defaultCategories();
const nameOf = (d: string, rules = [] as { term: string; categoryId: string }[]) =>
  cats.find((c) => c.id === suggestCategory(d, cats, rules)?.categoryId)?.name;

describe('categories', () => {
  it('has 20 defaults with unique ids', () => {
    expect(cats).toHaveLength(20);
    expect(new Set(cats.map((c) => c.id)).size).toBe(20);
  });
  it('normalizes', () => {
    expect(normalizeTerm('  Café  Crème! ')).toBe('cafe creme');
  });
  it('suggests by keyword', () => {
    expect(nameOf('Seafood Dinner am Strand')).toBe('Restaurants & Cafés');
    expect(nameOf('Thai-Massage')).toBe('Massage & Wellness');
    expect(nameOf('7-Eleven')).toBe('Lebensmittel & Supermarkt');
    expect(nameOf('Grab zum Hotel')).toBe('Lokaler Transport');
    expect(nameOf('Massagen')).toBe('Massage & Wellness');
    expect(nameOf('Fähre nach Koh Chang')).toBe('Fernverkehr');
  });
  it('learned rules win', () => {
    const massage = cats.find((c) => c.name === 'Massage & Wellness')!;
    expect(nameOf('Seafood Dinner', [{ term: 'seafood dinner', categoryId: massage.id }])).toBe('Massage & Wellness');
  });
  it('returns nothing for unknown text', () => {
    expect(suggestCategory('xyz', cats, [])).toBeUndefined();
    expect(suggestCategory('', cats, [])).toBeUndefined();
  });
});

describe('dictionary and typos', () => {
  const cats = defaultCategories();
  const cat = (text: string) => cats.find((c) => c.id === suggestCategory(text, cats, [])?.categoryId)?.name;
  it('has around 400+ built-in terms', () => {
    expect(dictionarySize()).toBeGreaterThan(400);
  });
  it('knows Thai dishes, shops and transport', () => {
    expect(cat('Khao Soi')).toBe('Restaurants & Cafés');
    expect(cat('Lomprayah Koh Tao')).toBe('Fernverkehr');
    expect(cat('Songthaew')).toBe('Lokaler Transport');
    expect(cat('Boots')).toBe('Drogerie & Hygiene');
    expect(cat('Bootstour')).toBe('Aktivitäten & Touren');
    expect(cat('Eistee')).toBe('Lebensmittel & Supermarkt');
    expect(cat('Suppe')).toBe('Restaurants & Cafés');
  });
  it('tolerates typos', () => {
    expect(cat('Massgae')).toBe('Massage & Wellness');
    expect(cat('Restaurnt')).toBe('Restaurants & Cafés');
    expect(cat('Sonencreme')).toBe('Drogerie & Hygiene');
    expect(cat('xyz')).toBeUndefined();
  });
  it('computes edit distances with transpositions', () => {
    expect(editDistance('massage', 'massgae')).toBe(1);
    expect(editDistance('abc', 'abc')).toBe(0);
    expect(editDistance('kitten', 'sitting')).toBe(3);
  });
});
