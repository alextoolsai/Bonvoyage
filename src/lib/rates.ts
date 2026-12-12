import { diffDays } from './dates';
import type { ISODate } from './types';

export interface RateResult {
  rate: number;
  /** ECB reference date the rate belongs to. */
  rateDate: ISODate;
}

const API = 'https://api.frankfurter.dev/v2/rates';

/**
 * Fetches the ECB reference rate (units of `currency` per 1 EUR) for `date`.
 * The API answers with the last business day on or before `date`.
 * Response format (checked 2026-12-12): [{"date":"2026-12-04","base":"EUR","quote":"THB","rate":36.783}]
 */
export async function fetchEcbRate(currency: string, date: ISODate, signal?: AbortSignal): Promise<RateResult> {
  const url = `${API}?base=EUR&quotes=${encodeURIComponent(currency)}&providers=ECB&date=${date}`;
  const res = await fetch(url, { signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
  if (!res.ok) throw new Error(`Kursabruf fehlgeschlagen (${res.status})`);
  const data: unknown = await res.json();
  return parseRateResponse(data, currency);
}

export function parseRateResponse(data: unknown, currency: string): RateResult {
  if (!Array.isArray(data)) throw new Error('Unerwartete Antwort der Kurs-API');
  const row = data.find((r): r is { date: string; quote: string; rate: number } =>
    typeof r === 'object' && r !== null && (r as { quote?: unknown }).quote === currency,
  );
  if (!row || typeof row.rate !== 'number' || !(row.rate > 0) || typeof row.date !== 'string') {
    throw new Error(`Kein Kurs für ${currency}`);
  }
  return { rate: row.rate, rateDate: row.date };
}

/**
 * A fetched rate is final unless the ECB may still publish a rate for the asked date:
 * that is the case when the returned date is older than the asked date and the asked date
 * is today or yesterday (ECB publishes around 16:00 CET).
 */
export function isRateFinal(askedDate: ISODate, rateDate: ISODate, today: ISODate): boolean {
  if (rateDate >= askedDate) return true;
  return diffDays(askedDate, today) >= 2;
}

/** Rates for future dates cannot exist yet: ask for today instead. */
export function rateQueryDate(date: ISODate, today: ISODate): ISODate {
  return date > today ? today : date;
}

