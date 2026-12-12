import Dexie, { type EntityTable } from 'dexie';
import { defaultCategories } from '../lib/categories';
import type {
  Category,
  Expense,
  Leg,
  LearnedRule,
  Person,
  Place,
  RateCacheEntry,
  Setting,
  Settlement,
  Trip,
} from '../lib/types';

export class BonVoyageDB extends Dexie {
  trips!: EntityTable<Trip, 'id'>;
  places!: EntityTable<Place, 'id'>;
  legs!: EntityTable<Leg, 'id'>;
  persons!: EntityTable<Person, 'id'>;
  expenses!: EntityTable<Expense, 'id'>;
  settlements!: EntityTable<Settlement, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  rateCache!: Dexie.Table<RateCacheEntry, [string, string]>;
  learnedRules!: EntityTable<LearnedRule, 'term'>;
  settings!: EntityTable<Setting, 'key'>;

  constructor(name = 'bonvoyage') {
    super(name);
    this.version(1).stores({
      trips: 'id, archived',
      places: 'id, tripId',
      persons: 'id',
      expenses: 'id, tripId, date, deletedAt, rateIsProvisional',
      settlements: 'id, tripId',
      categories: 'id, order',
      rateCache: '[currency+date]',
      learnedRules: 'term',
      settings: 'key',
    });
    // v2: travel legs between places
    this.version(2).stores({ legs: 'id, tripId' });
    this.on('populate', (tx) => {
      void tx.table('categories').bulkAdd(defaultCategories());
    });
  }
}

export const db = new BonVoyageDB();
