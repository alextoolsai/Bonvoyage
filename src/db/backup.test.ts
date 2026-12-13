import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { BACKUP_INTERVAL_MS, createBackup, needsBackupReminder, parseBackup, restoreBackup } from './backup';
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

describe('needsBackupReminder', () => {
  const now = 1_800_000_000_000;
  const day = 86_400_000;
  it('stays quiet without data or without changes since the last backup', () => {
    expect(needsBackupReminder({ now })).toBe(false);
    expect(needsBackupReminder({ now, lastBackup: now - 10 * day, lastChange: now - 11 * day })).toBe(false);
  });
  it('reminds right away if there was never a backup', () => {
    expect(needsBackupReminder({ now, lastChange: now - 1000 })).toBe(true);
  });
  it('reminds 3 days after the last backup if something changed', () => {
    expect(needsBackupReminder({ now, lastBackup: now - 2 * day, lastChange: now - day })).toBe(false);
    expect(needsBackupReminder({ now, lastBackup: now - BACKUP_INTERVAL_MS, lastChange: now - day })).toBe(true);
  });
  it('"Später" snoozes for 3 days', () => {
    expect(needsBackupReminder({ now, snoozedAt: now - day, lastChange: now - 1000 })).toBe(false);
    expect(needsBackupReminder({ now, lastBackup: now - 9 * day, snoozedAt: now - 4 * day, lastChange: now - 1000 })).toBe(true);
  });
});
