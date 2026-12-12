import { describe, expect, it } from 'vitest';
import { defaultCategories, normalizeTerm, suggestCategory } from './categories';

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
