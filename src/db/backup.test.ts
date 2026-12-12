import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { createBackup, parseBackup, restoreBackup } from './backup';
import { createTrip } from './repo';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('backup', () => {
  it('round-trips all data', async () => {
    const trip = await createTrip({ name: 'T', startDate: '2027-01-01', endDate: '2027-01-05', currency: 'THB', companionName: 'B', cardFeePct: 1 });
    await db.places.put({ id: 'p', tripId: trip.id, name: 'X', from: '2027-01-01', to: '2027-01-05', color: '#000' });
    const backup = parseBackup(JSON.stringify(await createBackup()));

    await db.trips.clear();
    await db.places.clear();
    await db.persons.clear();
    await restoreBackup(backup);

    expect((await db.trips.toArray()).map((t) => t.name)).toEqual(['T']);
    expect(await db.places.count()).toBe(1);
    expect(await db.persons.count()).toBe(2);
    expect(await db.categories.count()).toBe(20);
  });

  it('replaces existing data', async () => {
    const backup = parseBackup(JSON.stringify(await createBackup()));
    await createTrip({ name: 'Neu', startDate: '2027-01-01', endDate: '2027-01-05', currency: 'THB', cardFeePct: 0 });
    await restoreBackup(backup);
    expect(await db.trips.count()).toBe(0);
  });

  it('rejects foreign or broken files', () => {
    expect(() => parseBackup('nope')).toThrow(/kein JSON/);
    expect(() => parseBackup('{"app":"Other","data":{}}')).toThrow(/keine BonVoyage/);
    expect(() => parseBackup('{"app":"BonVoyage","format":99,"data":{}}')).toThrow(/neueren/);
    expect(() => parseBackup('{"app":"BonVoyage","format":1,"data":{"trips":[]}}')).toThrow(/unvollständig/);
  });
});
