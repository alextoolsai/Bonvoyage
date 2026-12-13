import type { Category, LearnedRule } from './types';
import { DICTIONARY } from './dictionary';

type Def = [id: string, emoji: string, name: string, color: string, keywords: string[], defaultSplit?: 'me' | 'equal'];

// Fixed IDs so that default categories are identical on every device (needed for sync later).
const DEFS: Def[] = [
  ['c79011d2-8a30-4e4e-a01f-4bba19c409d7', '🏠', 'Unterkunft', '#4F6BD8', ['hotel', 'hostel', 'airbnb', 'bungalow', 'resort', 'guesthouse', 'gasthaus', 'unterkunft', 'zimmer', 'room', 'villa', 'homestay', 'übernachtung'], 'equal'],
  ['052ed0a6-5776-4b32-8046-e8875364ed9d', '🍜', 'Restaurants & Cafés', '#EA7A3B', ['pad thai', 'dinner', 'lunch', 'frühstück', 'breakfast', 'abendessen', 'mittagessen', 'café', 'cafe', 'coffee', 'kaffee', 'streetfood', 'restaurant', 'essen', 'curry', 'som tam', 'khao', 'seafood', 'pizza', 'burger', 'smoothie', 'shake', 'brunch', 'bakery', 'bäckerei']],
  ['5be7a01d-b4c5-46ee-b71c-75ba099e7c8d', '🛒', 'Lebensmittel & Supermarkt', '#14A38B', ['7-eleven', '7eleven', '7/11', 'seven eleven', 'family mart', 'familymart', 'lotus', 'big c', 'tops', 'supermarkt', 'supermarket', 'wasser', 'water', 'snacks', 'snack', 'obst', 'fruit', 'früchte', 'mango', 'lebensmittel']],
  ['40bb4132-9949-40fb-b371-3f0c04ae263d', '🍹', 'Getränke & Nightlife', '#E0592A', ['bier', 'beer', 'chang', 'leo', 'singha', 'cocktail', 'bar', 'club', 'drinks', 'drink', 'wein', 'wine', 'mojito', 'bucket', 'party']],
  ['ccb18a58-cf65-4a43-954f-2eaab481c56e', '⛴️', 'Fernverkehr', '#6D5BD0', ['flug', 'flight', 'fähre', 'ferry', 'nachtzug', 'zug', 'train', 'bus', 'speedboat', 'airline', 'airasia', 'minivan', 'van'], 'equal'],
  ['d85f4c30-74c1-4e04-81ca-b339f2f6d5ce', '🛺', 'Lokaler Transport', '#D9A21B', ['grab', 'bolt', 'tuk-tuk', 'tuktuk', 'tuk tuk', 'taxi', 'songthaew', 'bts', 'mrt', 'skytrain', 'longtail', 'boot', 'boat', 'motorbike taxi'], 'equal'],
  ['4f42ceba-e06e-4f3e-ae0d-fd00f27c641e', '🛵', 'Mietfahrzeuge & Sprit', '#E5A50A', ['vespa', 'roller', 'scooter', 'benzin', 'tankstelle', 'petrol', 'gas', 'sprit', 'mietwagen', 'rental', 'moped'], 'equal'],
  ['11f7f448-1f35-4dd6-b65f-616744da63f7', '🤿', 'Aktivitäten & Touren', '#7A5AF8', ['tour', 'schnorcheln', 'snorkel', 'tauchen', 'diving', 'kochkurs', 'cooking class', 'ausflug', 'kajak', 'kayak', 'trekking', 'muay thai', 'yoga', 'elefant', 'elephant']],
  ['ec5bb2ee-1cc6-4231-a96a-0c611b94d335', '🎟️', 'Eintritte', '#9B6BDF', ['tempel', 'temple', 'wat', 'nationalpark', 'national park', 'museum', 'eintritt', 'ticket', 'entrance', 'palast', 'palace']],
  ['de1fdb91-4463-421a-a579-6ab6891e4452', '💆', 'Massage & Wellness', '#E05A8A', ['massage', 'spa', 'thai massage', 'pediküre', 'pedicure', 'maniküre', 'manicure', 'fußmassage', 'foot massage', 'wellness'], 'me'],
  ['4fff8ad2-706f-4ebf-a8cc-d5c283a00732', '💉', 'Gesundheit', '#5A7BC2', ['impfung', 'apotheke', 'pharmacy', 'arzt', 'doctor', 'medikament', 'medizin', 'mosquito', 'mückenspray', 'klinik', 'hospital', 'krankenhaus', 'tabletten']],
  ['398f1354-0102-416f-81aa-1bd87d310683', '🛡️', 'Versicherung', '#C2414B', ['reiseversicherung', 'auslandskranken', 'versicherung', 'insurance']],
  ['413dff0a-1bb6-430d-acb2-76baef9fa493', '🛂', 'Visa & Gebühren', '#4B8DB8', ['visum', 'visa', 'einreise', 'immigration', 'tdac']],
  ['c9682f75-35c0-4b55-b7ef-21793e35f5ca', '📶', 'SIM & Internet', '#2F9BD6', ['sim', 'esim', 'ais', 'true', 'dtac', 'datenvolumen', 'internet', 'wifi', 'wlan', 'airalo']],
  ['461a6c42-3c06-440b-beab-bbc1a4fc5f09', '🛍️', 'Shopping & Souvenirs', '#D64F9C', ['markt', 'market', 'kleidung', 'souvenir', 'geschenk', 'gift', 'shirt', 'hose', 'night market', 'nachtmarkt', 'shopping'], 'me'],
  ['f601ee56-a7bb-422d-b103-e333f19e3c92', '🧴', 'Drogerie & Hygiene', '#3BAFA0', ['sonnencreme', 'sunscreen', 'shampoo', 'zahnpasta', 'toothpaste', 'drogerie', 'watsons', 'boots', 'deo', 'duschgel']],
  ['76513f9d-5715-44d7-82ea-e33f0e410387', '🧺', 'Wäscherei', '#6A8CAF', ['laundry', 'wäsche', 'wäscherei', 'waschen']],
  ['e880e917-a9c3-4d54-848d-5c0a9cbe1ff4', '🙏', 'Trinkgeld', '#B9833B', ['tip', 'trinkgeld', 'tips']],
  ['13b95c93-a0f2-4652-92e0-ae0dc239ff07', '🏧', 'Bank- & Automatengebühren', '#64748B', ['atm', 'automat', 'gebühr', 'fee', 'bankgebühr', 'abhebung']],
  ['15af7b83-1f3a-424b-a265-9ac26ade8414', '📦', 'Sonstiges', '#8A94A3', []],
];

export const ACCOMMODATION_CATEGORY_ID = 'c79011d2-8a30-4e4e-a01f-4bba19c409d7';
export const OTHER_CATEGORY_ID = '15af7b83-1f3a-424b-a265-9ac26ade8414';
export const ATM_FEE_CATEGORY_ID = '13b95c93-a0f2-4652-92e0-ae0dc239ff07';

export function defaultCategories(): Category[] {
  return DEFS.map(([id, emoji, name, color, keywords, defaultSplit], order) => ({
    id,
    emoji,
    name,
    color,
    keywords,
    order,
    hiddenInTripIds: [],
    ...(defaultSplit ? { defaultSplit } : {}),
  }));
}

/** Lower case, no diacritics, single spaces – used for rule terms and keyword matching. */
export function normalizeTerm(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9/+\-\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface CategorySuggestion {
  categoryId: string;
  source: 'rule' | 'auto';
}

/** Damerau-Levenshtein distance (optimal string alignment), capped for speed. */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
    }
  }
  return d[a.length]![b.length]!;
}

/** All terms of a category: built-in dictionary plus its own (user-editable) keywords. */
export function categoryTerms(c: Pick<Category, 'id' | 'keywords'>): string[] {
  return [...new Set([...(DICTIONARY[c.id] ?? []), ...c.keywords].map(normalizeTerm).filter(Boolean))];
}

/**
 * Suggests a category for a description: learned rules first, then the dictionary.
 * Terms match on word starts; the term appearing first in the text wins (ties → longer term).
 * Without an exact hit, single words of 5+ letters may differ by one typo (8+ letters: two).
 */
export function suggestCategory(
  description: string,
  categories: Category[],
  rules: LearnedRule[],
): CategorySuggestion | undefined {
  const text = normalizeTerm(description);
  if (!text) return undefined;

  const rule = rules.find((r) => r.term === text);
  if (rule && categories.some((c) => c.id === rule.categoryId)) return { categoryId: rule.categoryId, source: 'rule' };

  // Hyphens count as word separators ("Thai-Massage"), but terms like "7-eleven" still match as typed.
  const variants = [` ${text} `, ` ${text.replace(/-/g, ' ')} `];
  const termsByCat = categories.map((c) => ({ id: c.id, terms: categoryTerms(c) }));
  let best: { id: string; pos: number; len: number } | undefined;
  for (const { id, terms } of termsByCat) {
    for (const k of terms) {
      for (const v of variants) {
        const pos = v.indexOf(` ${k}`); // word-start match, also finds "massagen"
        if (pos < 0) continue;
        if (!best || pos < best.pos || (pos === best.pos && k.length > best.len)) best = { id, pos, len: k.length };
      }
    }
  }
  if (best) return { categoryId: best.id, source: 'auto' };

  // Typo tolerance: compare each word with single-word terms of similar length.
  const words = text.replace(/-/g, ' ').split(' ');
  let fuzzy: { id: string; wordIdx: number; dist: number } | undefined;
  words.forEach((w, wordIdx) => {
    if (w.length < 5) return;
    const max = w.length >= 8 ? 2 : 1;
    for (const { id, terms } of termsByCat) {
      for (const k of terms) {
        if (k.includes(' ') || k.length < 5) continue;
        const dist = editDistance(w, k, max);
        if (dist > max) continue;
        if (!fuzzy || wordIdx < fuzzy.wordIdx || (wordIdx === fuzzy.wordIdx && dist < fuzzy.dist)) fuzzy = { id, wordIdx, dist };
      }
    }
  });
  return fuzzy ? { categoryId: fuzzy.id, source: 'auto' } : undefined;
}
