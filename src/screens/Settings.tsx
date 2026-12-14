import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { getSetting, setSetting, SETTING_ANIMATION } from '../db/repo';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import type { TripData } from '../data/useTripData';
import { getThemePref, setThemePref, type ThemePref } from '../lib/theme';
import { exportBackupFile, parseBackup, restoreBackup, SETTING_LAST_BACKUP, shareOrDownload, type Backup } from '../db/backup';
import { csvFileName, expensesToCsv } from '../lib/csv';
import { tripToXlsx, xlsxFileName } from '../lib/excelExport';
import { todayISO } from '../lib/dates';
import { restartTutorial } from '../components/Tutorial';
import { HomeSheet } from '../components/HomeSheet';
import { SETTING_HOME } from '../db/repo';
import type { HomePlace } from '../lib/types';

/** App-wide settings (gear icon): appearance, categories, backup, help. */
export function Settings({ data }: { data: TripData }) {
  const navigate = useNavigate();
  const { trip, places } = data;
  const home = useLiveQuery(() => db.settings.get(SETTING_HOME), [])?.value as HomePlace | null | undefined;
  const [editHome, setEditHome] = useState(false);
  const trashCount = useLiveQuery(() => db.expenses.where('deletedAt').above(0).count(), []) ?? 0;
  const [animation, setAnimation] = useState(true);
  const [theme, setTheme] = useState<ThemePref>(getThemePref);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const lastBackup = useLiveQuery(() => db.settings.get(SETTING_LAST_BACKUP), [])?.value as number | undefined;
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<Backup | null>(null);

  async function doExport() {
    setBackupMsg(null);
    try {
      const r = await exportBackupFile();
      if (r === 'downloaded') setBackupMsg('Sicherung heruntergeladen.');
      if (r === 'shared') setBackupMsg('Sicherung erstellt. Tipp: „In Dateien sichern“ → iCloud Drive.');
    } catch {
      setBackupMsg('Die Sicherung konnte nicht erstellt werden.');
    }
  }

  async function doExcel() {
    setBackupMsg(null);
    try {
      const bytes = tripToXlsx({ trip, expenses: data.expenses, categories: data.categoryById, persons: data.persons, places, meId: data.me.id }, todayISO());
      const file = new File([bytes], xlsxFileName(trip.name, todayISO()), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const r = await shareOrDownload(file, `${trip.name} – Ausgaben`);
      if (r === 'downloaded') setBackupMsg('Excel-Datei heruntergeladen.');
    } catch {
      setBackupMsg('Die Excel-Datei konnte nicht erstellt werden.');
    }
  }

  async function doCsv() {
    setBackupMsg(null);
    const csv = expensesToCsv({ trip, expenses: data.expenses, categories: data.categoryById, persons: data.persons, places, meId: data.me.id });
    try {
      const r = await shareOrDownload(new File([csv], csvFileName(trip.name, todayISO()), { type: 'text/csv' }), `${trip.name} – Ausgaben`);
      if (r === 'downloaded') setBackupMsg('CSV heruntergeladen.');
    } catch {
      setBackupMsg('Die CSV-Datei konnte nicht erstellt werden.');
    }
  }

  async function pickImport(file: File | undefined) {
    if (!file) return;
    setBackupMsg(null);
    try {
      setPendingImport(parseBackup(await file.text()));
    } catch (e) {
      setBackupMsg((e as Error).message);
    }
  }

  useEffect(() => {
    void getSetting(SETTING_ANIMATION, true).then(setAnimation);
    void navigator.storage?.persisted?.().then(setPersisted);
  }, []);

  return (
    <div className="page page--plain">
      <div className="topbar">
        <button className="round-btn" aria-label="Zurück" onClick={() => navigate(-1)}><Icon name="back" /></button>
        <h1>Einstellungen</h1>
        <span />
      </div>

      <h2 className="section-title">Allgemein</h2>
      <div className="card card--list">
        <button className="list-item" onClick={() => setEditHome(true)}>
          <span className="list-item__main">Zuhause</span>
          <span className="list-item__value">{home?.name ?? 'nicht festgelegt'}</span>
          <Icon name="chevron" className="chev" />
        </button>
        <button className="list-item" onClick={() => navigate('/kategorien')}>
          <span className="list-item__main">Kategorien</span>
          <Icon name="chevron" className="chev" />
        </button>
        <button className="list-item" onClick={() => navigate('/papierkorb')}>
          <span className="list-item__main">Papierkorb</span>
          <span className="list-item__value">{trashCount}</span>
          <Icon name="chevron" className="chev" />
        </button>
        <div className="list-item">
          <span className="list-item__main">Darstellung</span>
          <span className="seg" role="group" aria-label="Darstellung">
            {([['light', 'Hell'], ['dark', 'Dunkel'], ['auto', 'Auto']] as const).map(([value, label]) => (
              <button key={value} aria-pressed={theme === value} onClick={() => { setTheme(value); setThemePref(value); }}>{label}</button>
            ))}
          </span>
        </div>
        <div className="list-item">
          <span className="list-item__main">Speicher-Animation</span>
          <span className="seg" role="group" aria-label="Speicher-Animation">
            <button aria-pressed={animation} onClick={() => { setAnimation(true); void setSetting(SETTING_ANIMATION, true); }}>An</button>
            <button aria-pressed={!animation} onClick={() => { setAnimation(false); void setSetting(SETTING_ANIMATION, false); }}>Aus</button>
          </span>
        </div>
        <div className="list-item">
          <span className="list-item__main">
            Dauerhafter Speicher
            <span className="row__sub" style={{ display: 'block' }}>
              {persisted ? 'aktiv – iOS löscht die Daten nicht automatisch' : 'nicht bestätigt – App über „Zum Home-Bildschirm“ installieren'}
            </span>
          </span>
        </div>
      </div>

      <h2 className="section-title">Datensicherung</h2>
      <div className="card card--list">
        <button className="list-item" onClick={() => void doExport()}>
          <span className="list-item__main">
            Sicherung exportieren
            <span className="row__sub" style={{ display: 'block' }}>
              {lastBackup ? `Zuletzt: ${new Date(lastBackup).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Noch nie gesichert'}
            </span>
          </span>
          <Icon name="chevron" className="chev" />
        </button>
        <button className="list-item" onClick={() => void doExcel()}>
          <span className="list-item__main">
            Diese Reise als Excel
            <span className="row__sub" style={{ display: 'block' }}>Übersicht und alle {data.expenses.length} Ausgaben · Excel oder Numbers</span>
          </span>
          <Icon name="chevron" className="chev" />
        </button>
        <button className="list-item" onClick={() => void doCsv()}>
          <span className="list-item__main">
            Rohdaten als CSV
            <span className="row__sub" style={{ display: 'block' }}>Ohne Gestaltung, für andere Programme</span>
          </span>
          <Icon name="chevron" className="chev" />
        </button>
        <label className="list-item" style={{ cursor: 'pointer' }}>
          <span className="list-item__main">
            Sicherung wiederherstellen
            <span className="row__sub" style={{ display: 'block' }}>Ersetzt alle Daten auf diesem Gerät</span>
          </span>
          <Icon name="chevron" className="chev" />
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => { void pickImport(e.target.files?.[0]); e.target.value = ''; }}
          />
        </label>
      </div>
      {backupMsg && <p className="hint" style={{ marginTop: 10 }}>{backupMsg}</p>}
      <p className="hint" style={{ marginTop: 14 }}>
        Deine Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig, z. B. in iCloud Drive – ohne Sicherung sind sie bei Verlust des iPhones weg.
      </p>

      {pendingImport && (
        <Sheet title="Sicherung wiederherstellen?" onClose={() => setPendingImport(null)}>
          <p style={{ margin: '0 4px 12px' }}>
            Sicherung vom{' '}
            <strong>{new Date(pendingImport.exportedAt).toLocaleString('de-DE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</strong>
            {' '}mit {pendingImport.data.trips.length} {pendingImport.data.trips.length === 1 ? 'Reise' : 'Reisen'} und{' '}
            {pendingImport.data.expenses.length} Ausgaben.
          </p>
          <p className="hint" style={{ margin: '0 4px 16px' }}>Alle aktuellen Daten auf diesem Gerät werden ersetzt. Das lässt sich nicht rückgängig machen.</p>
          <button
            className="btn btn--danger-solid"
            onClick={async () => {
              await restoreBackup(pendingImport);
              setPendingImport(null);
              location.hash = '#/';
              location.reload();
            }}
          >
            Ja, wiederherstellen
          </button>
          <button className="btn btn--light" style={{ marginTop: 8 }} onClick={() => setPendingImport(null)}>Abbrechen</button>
        </Sheet>
      )}

      {editHome && <HomeSheet home={home ?? undefined} onClose={() => setEditHome(false)} />}
      <h2 className="section-title">Hilfe</h2>
      <div className="card card--list">
        <button className="list-item" onClick={() => { restartTutorial(); navigate('/'); }}>
          <span className="list-item__main">
            Einführung neu starten
            <span className="row__sub" style={{ display: 'block' }}>Zeigt die Hinweise zu den wichtigsten Knöpfen noch einmal</span>
          </span>
          <Icon name="chevron" className="chev" />
        </button>
      </div>
    </div>
  );
}
