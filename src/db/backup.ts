import { db } from './db';
import { todayISO } from '../lib/dates';

export const BACKUP_FORMAT = 1;
export const SETTING_LAST_BACKUP = 'lastBackupAt';

const TABLES = ['trips', 'places', 'legs', 'persons', 'expenses', 'settlements', 'categories', 'learnedRules', 'settings', 'rateCache'] as const;
type TableName = (typeof TABLES)[number];

export interface Backup {
  app: 'BonVoyage';
  format: number;
  exportedAt: string;
  data: Record<TableName, unknown[]>;
}

/** Everything stored on this device as one JSON-serialisable object. */
export async function createBackup(now = new Date()): Promise<Backup> {
  const data = {} as Record<TableName, unknown[]>;
  await db.transaction('r', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) data[t] = await db.table(t).toArray();
  });
  return { app: 'BonVoyage', format: BACKUP_FORMAT, exportedAt: now.toISOString(), data };
}

/** Throws a German error message if the file is not a usable BonVoyage backup. */
export function parseBackup(text: string): Backup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('Die Datei ist keine gültige Sicherung (kein JSON).');
  }
  const b = json as Partial<Backup>;
  if (!b || b.app !== 'BonVoyage' || typeof b.data !== 'object' || b.data === null) {
    throw new Error('Die Datei ist keine BonVoyage-Sicherung.');
  }
  if (typeof b.format !== 'number' || b.format > BACKUP_FORMAT) {
    throw new Error('Diese Sicherung stammt aus einer neueren App-Version. Bitte zuerst die App aktualisieren.');
  }
  for (const t of ['trips', 'persons', 'expenses', 'categories'] as const) {
    if (!Array.isArray(b.data[t])) throw new Error(`Die Sicherung ist unvollständig (${t} fehlt).`);
  }
  return b as Backup;
}

/** Replaces all data on this device with the backup. */
export async function restoreBackup(backup: Backup): Promise<void> {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear();
      const rows = backup.data[t];
      if (Array.isArray(rows) && rows.length) await db.table(t).bulkPut(rows);
    }
  });
}

export function backupFileName(date = todayISO()): string {
  return `bonvoyage-sicherung-${date}.json`;
}

/**
 * Offers the backup file via the iOS share sheet ("In Dateien sichern", AirDrop …),
 * or as a download where sharing files is not supported.
 */
export async function exportBackupFile(): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const backup = await createBackup();
  const result = await shareOrDownload(new File([JSON.stringify(backup)], backupFileName(), { type: 'application/json' }), 'BonVoyage-Sicherung');
  if (result !== 'cancelled') await db.settings.put({ key: SETTING_LAST_BACKUP, value: Date.now() });
  return result;
}

/** iOS share sheet ("In Dateien sichern", AirDrop …) where possible, otherwise a normal download. */
export async function shareOrDownload(file: File, title: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelled';
      throw e;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

export const SETTING_BACKUP_SNOOZE = 'backupSnoozedAt';
export const BACKUP_INTERVAL_MS = 3 * 86_400_000;

/**
 * Remind every 3 days, but only if something changed since the last backup.
 * "Später" snoozes for another 3 days.
 */
export function needsBackupReminder(o: { lastBackup?: number; snoozedAt?: number; lastChange?: number; now: number }): boolean {
  if (!o.lastChange) return false;
  if (o.lastBackup && o.lastChange <= o.lastBackup) return false;
  const since = Math.max(o.lastBackup ?? 0, o.snoozedAt ?? 0);
  // Never backed up and never snoozed: remind as soon as there is data.
  if (since === 0) return true;
  return o.now - since >= BACKUP_INTERVAL_MS;
}
