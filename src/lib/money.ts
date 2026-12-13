import type { PaymentMethod } from './types';

/** Decimal places of the smallest unit. Defaults to 2. */
const ZERO_DECIMALS = new Set(['JPY', 'KRW', 'ISK', 'VND', 'CLP', 'HUF', 'IDR']);

export function currencyDecimals(currency: string): number {
  return ZERO_DECIMALS.has(currency) ? 0 : 2;
}

/**
 * Converts an amount in minor units of `currency` to EUR cents.
 * The result is an unrounded number: rounding happens only for display.
 * rate = units of `currency` per 1 EUR.
 */
export function toEurCents(
  amountMinor: number,
  currency: string,
  rate: number,
  paymentMethod: PaymentMethod = 'cash',
  cardFeePct = 0,
): number {
  const major = amountMinor / 10 ** currencyDecimals(currency);
  const eur = currency === 'EUR' ? major : major / rate;
  const fee = paymentMethod === 'card' ? 1 + cardFeePct / 100 : 1;
  return eur * fee * 100;
}

// ---------- keypad input ----------

/** Applies one keypad key ('0'–'9', ',', 'back') to the typed string. */
export function applyKey(input: string, key: string, currency: string): string {
  const decimals = currencyDecimals(currency);
  if (key === 'back') return input.slice(0, -1);
  if (key === ',') {
    if (decimals === 0 || input.includes(',')) return input;
    return (input === '' ? '0' : input) + ',';
  }
  if (!/^\d$/.test(key)) return input;
  const [intPart = '', frac] = input.split(',');
  if (frac !== undefined) {
    if (frac.length >= decimals) return input;
    return input + key;
  }
  if (intPart === '0') return key; // no leading zeros
  if (intPart.length >= 9) return input;
  return input + key;
}

/** "1500,5" → 150050 (for 2 decimals). */
export function inputToMinor(input: string, currency: string): number {
  if (input === '') return 0;
  const decimals = currencyDecimals(currency);
  const [intPart = '0', frac = ''] = input.split(',');
  const fracPadded = (frac + '0'.repeat(decimals)).slice(0, decimals);
  return Number(intPart || '0') * 10 ** decimals + Number(fracPadded || '0');
}

/** 150050 → "1500,5"; inverse of inputToMinor, used when editing. */
export function minorToInput(minor: number, currency: string): string {
  const decimals = currencyDecimals(currency);
  if (minor === 0) return '';
  if (decimals === 0) return String(minor);
  const intPart = Math.trunc(minor / 10 ** decimals);
  let frac = String(minor % 10 ** decimals).padStart(decimals, '0').replace(/0+$/, '');
  return frac ? `${intPart},${frac}` : String(intPart);
}

/** Shows the typed input with thousands separators: "1500,5" → "1.500,5". */
export function formatInput(input: string): string {
  if (input === '') return '0';
  const [intPart = '0', frac] = input.split(',');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return frac !== undefined ? `${grouped},${frac}` : grouped;
}

// ---------- display ----------

const eur2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const eur0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

/** 800 → "8,00 €" */
export function formatEur(cents: number): string {
  return `${eur2.format(Math.round(cents) / 100)} €`;
}

/** 6633 → "66 €" */
export function formatEurWhole(cents: number): string {
  return `${eur0.format(Math.round(cents / 100))} €`;
}

/** 30000 THB-minor → "300 THB", 30050 → "300,50 THB". Decimals only if non-zero. */
export function formatMinor(minor: number, currency: string): string {
  const decimals = currencyDecimals(currency);
  const major = minor / 10 ** decimals;
  const fmt = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: Number.isInteger(major) ? 0 : decimals,
    maximumFractionDigits: decimals,
  });
  return `${fmt.format(major)} ${currency}`;
}

/** 37.5 → "37,50"; up to 4 decimals for small rates like 1.0855. */
export function formatRate(rate: number): string {
  return new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(rate);
}

/** "37,5" / "37.50" → 37.5; NaN when invalid. */
export function parseRate(text: string): number {
  const cleaned = text.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return NaN;
  const n = Number(cleaned);
  return n > 0 ? n : NaN;
}

/** Euro text input → cents: "1.500" / "1500,50" / "1500 €"; "" → 0; invalid → NaN. */
export function parseEurText(text: string): number {
  const t = text.trim().replace(/\./g, '').replace(/\s|€/g, '');
  if (t === '') return 0;
  if (!/^\d+(,\d{1,2})?$/.test(t)) return NaN;
  const [i, f = ''] = t.split(',');
  return Number(i) * 100 + Number((f + '00').slice(0, 2));
}

/** Cents → editable euro text: 350000 → "3500", 1050 → "10,50", 0 → "". */
export function centsToEurText(cents: number | undefined): string {
  if (!cents) return '';
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace('.', ',');
}
