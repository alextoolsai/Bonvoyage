import { splitOnlyMe } from '../lib/split';
import type { Expense, Place, Trip } from '../lib/types';

/** EUR expense of 10,00 € on 2027-01-10, paid and used by "me" only. */
export const exp = (over: Partial<Expense> = {}): Expense => ({
  id: Math.random().toString(36).slice(2), tripId: 't', date: '2027-01-10', description: '', amountMinor: 1000, currency: 'EUR', rate: 1,
  rateIsManual: false, rateIsProvisional: false, categoryId: 'c', categorySource: 'auto', paymentMethod: 'cash',
  isPrepaid: false, isPrivate: false, payerId: 'me', split: splitOnlyMe('me'), note: '', createdAt: 0, updatedAt: 0,
  createdBy: 'me', ...over,
});

/** 10-day trip 2027-01-08 … 2027-01-17. */
export const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 't', name: 'T', startDate: '2027-01-08', endDate: '2027-01-17', homeCurrency: 'EUR', currencies: ['EUR'], budgetMode: 'total',
  budgetAmount: 0, cardFeePct: 0, participantIds: ['me'], archived: false, createdAt: 0, updatedAt: 0, ...over,
});

export const place = (id: string, from: string, to: string): Place => ({ id, tripId: 't', name: id, from, to, color: '#000' });
