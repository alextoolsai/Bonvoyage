export type ISODate = string; // YYYY-MM-DD, local calendar date

export type BudgetMode = 'total' | 'daily';
export type PaymentMethod = 'cash' | 'card';
export type SplitMode = 'equal' | 'pct' | 'amount';
export type CategorySource = 'auto' | 'manual' | 'rule';

export interface Trip {
  id: string;
  name: string;
  startDate: ISODate;
  endDate: ISODate;
  homeCurrency: string; // always EUR for now
  /** Local currencies used on this trip; the first one is the default for new expenses. */
  currencies: string[];
  budgetMode: BudgetMode;
  /** Minor units of homeCurrency; total or per day depending on budgetMode. */
  budgetAmount: number;
  /** Card surcharge in percent, e.g. 1.75. Applies only to card payments. */
  cardFeePct: number;
  participantIds: string[];
  defaultSplit?: SplitDefault;
  /** Optional budget per category for this trip, EUR cents (categoryId → cents). */
  categoryBudgets?: Record<string, number>;
  /** Journey from home to the first place / back home (flight numbers, times). */
  outbound?: LegSegment[];
  inbound?: LegSegment[];
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export type SplitDefault = 'me' | 'equal';

export interface Place {
  id: string;
  tripId: string;
  name: string;
  from: ISODate;
  to: ISODate;
  budget?: number;
  color: string;
  /** Position for the map (WGS84), set from the city list or by tapping the map. */
  lat?: number;
  lon?: number;
}

/** Home town as start/end of the journey on the map (city only, stays on the device). */
export interface HomePlace {
  name: string;
  lat: number;
  lon: number;
}

export type TransportMode = 'flight' | 'train' | 'bus' | 'car' | 'ferry' | 'scooter';

/** One part of a journey, e.g. the ferry: number and local times ("2027-01-12T08:30"). */
export interface LegSegment {
  mode: TransportMode;
  number?: string;
  departAt?: string;
  arriveAt?: string;
  /** Where this part ends if it is a stopover, e.g. "Doha" (empty for the last part). */
  to?: string;
}

/** Travel between two consecutive places of a trip, e.g. Bangkok → Koh Chang by bus + ferry. */
export interface Leg {
  id: string;
  tripId: string;
  fromPlaceId: string;
  toPlaceId: string;
  modes: TransportMode[];
  /** Optional details per means of transport, in travel order. */
  segments?: LegSegment[];
  /** Travel day; defaults to the start of the destination. */
  date?: ISODate;
  note: string;
}

export interface Person {
  id: string;
  name: string;
  isMe: boolean;
  accountId?: string;
}

export interface SplitShare {
  personId: string;
  /** equal: weight (usually 1), pct: percent, amount: minor units */
  value: number;
  settled: boolean;
}

export interface Split {
  mode: SplitMode;
  shares: SplitShare[];
}

export interface PlaceShare {
  placeId: string;
  pct: number;
}

export interface Period {
  start: ISODate;
  days: number;
  mode: BudgetMode;
}

export interface Expense {
  id: string;
  tripId: string;
  date: ISODate;
  description: string;
  amountMinor: number;
  currency: string;
  /** Units of `currency` per 1 EUR, e.g. 37.5 for THB. 1 for EUR. */
  rate: number;
  rateIsManual: boolean;
  rateIsProvisional: boolean;
  categoryId: string;
  categorySource: CategorySource;
  paymentMethod: PaymentMethod;
  isPrepaid: boolean;
  isPrivate: boolean;
  placeShares?: PlaceShare[];
  /** Set when the expense belongs to a travel route ("<fromPlaceId>><toPlaceId>"). */
  routeKey?: string;
  payerId: string;
  split: Split;
  period?: Period;
  note: string;
  createdAt: number;
  updatedAt: number;
  createdBy: string;
  deletedAt?: number;
}

export interface Settlement {
  id: string;
  tripId: string;
  fromPersonId: string;
  toPersonId: string;
  amountMinor: number;
  currency: string;
  date: ISODate;
  note: string;
  /** Units of `currency` per 1 EUR at the time of the settlement (1 for EUR). */
  rate?: number;
  expenseId?: string;
  createdAt?: number;
}

export interface Category {
  id: string;
  name: string;
  emoji: string;
  color: string;
  keywords: string[];
  order: number;
  hiddenInTripIds: string[];
  defaultSplit?: SplitDefault;
}

export interface RateCacheEntry {
  currency: string;
  /** The date that was asked for. */
  date: ISODate;
  /** The ECB reference date the rate belongs to (last business day on or before `date`). */
  rateDate: ISODate;
  rate: number;
}

export interface LearnedRule {
  term: string;
  categoryId: string;
}

export interface Setting {
  key: string;
  value: unknown;
}
