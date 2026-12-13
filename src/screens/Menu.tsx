import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { deletePlace, getSetting, savePlace, setSetting, SETTING_ANIMATION } from '../db/repo';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { LegSheet, ModeIcons } from '../components/LegSheet';
import { interleave, modeLabel, type Route } from '../lib/legs';
import type { TripData } from '../data/useTripData';
import { daysInclusive, formatShortDate, isValidISODate } from '../lib/dates';
import { PLACE_COLORS } from '../lib/places';
import type { Place } from '../lib/types';
import { getThemePref, setThemePref, type ThemePref } from '../lib/theme';
import { centsToEurText, parseEurText } from '../lib/money';
import { exportBackupFile, parseBackup, restoreBackup, SETTING_LAST_BACKUP, shareOrDownload, type Backup } from '../db/backup';
import { csvFileName, expensesToCsv } from '../lib/csv';
import { todayISO } from '../lib/dates';

export function Menu({ data }: { data: TripData }) {
  const navigate = useNavigate();
  const { trip, places, legs, participants } = data;
  const [editRoute, setEditRoute] = useState<Route | null>(null);
  const trashCount = useLiveQuery(() => db.expenses.where('deletedAt').above(0).count(), []) ?? 0;
  const [animation, setAnimation] = useState(true);
  const [theme, setTheme] = useState<ThemePref>(getThemePref);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [editPlace, setEditPlace] = useState<Place | 'new' | null>(null);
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
        <h1>Menü</h1>
        <span />
      </div>

      <h2 className="section-title">Diese Reise</h2>
      <div className="card card--list">
        <button className="list-item" onClick={() => navigate('/reise')}>
          <span className="list-item__main">
            {trip.name}
            <span className="row__sub" style={{ display: 'block' }}>
              {formatShortDate(trip.startDate)} – {formatShortDate(trip.endDate, new Date().getFullYear())} · {daysInclusive(trip.startDate, trip.endDate)} Tage · {participants.map((p) => (p.isMe ? 'Ich' : p.name)).join(', ')}
            </span>
          </span>
          <Icon name="chevron" className="chev" />
        </button>
      </div>

      <h2 className="section-title">
        <span>Orte</span>
        <button className="link" style={{ fontSize: 16, padding: '6px 0' }} onClick={() => setEditPlace('new')}>+ Ort</button>
      </h2>
      <div className="card card--list">
        {places.length === 0 && <p className="empty">Noch keine Orte. Orte helfen dir, Kosten pro Station zu vergleichen.</p>}
        {interleave(places, legs).map((item) => {
          if (item.kind === 'route') {
            const r = item.route;
            const modes = r.leg?.modes ?? [];
            return (
              <button key={r.key} className="leg-row" onClick={() => setEditRoute(r)}>
                <span aria-hidden="true">↓</span>
                {modes.length > 0 ? (
                  <>
                    <ModeIcons modes={modes} />
                    <span className="list-item__main">{modes.map(modeLabel).join(' + ')} · {formatShortDate(r.date)}</span>
                  </>
                ) : (
                  <span className="list-item__main link">Wie reist du weiter?</span>
                )}
              </button>
            );
          }
          const p = item.place;
          return (
            <button key={p.id} className="list-item" onClick={() => setEditPlace(p)}>
              <span className="dot" style={{ background: p.color }} />
              <span className="list-item__main">{p.name}</span>
              <span className="list-item__value">{formatShortDate(p.from)} – {formatShortDate(p.to)}</span>
              <Icon name="chevron" className="chev" />
            </button>
          );
        })}
      </div>

      <h2 className="section-title">App</h2>
      <div className="card card--list">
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
        <button className="list-item" onClick={() => void doCsv()}>
          <span className="list-item__main">
            Diese Reise als CSV
            <span className="row__sub" style={{ display: 'block' }}>Für Excel oder Numbers · {data.expenses.length} Ausgaben</span>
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

      {editRoute && <LegSheet route={editRoute} tripId={trip.id} onClose={() => setEditRoute(null)} />}
      {editPlace && (
        <PlaceSheet
          place={editPlace === 'new' ? undefined : editPlace}
          data={data}
          onClose={() => setEditPlace(null)}
        />
      )}
    </div>
  );
}

function PlaceSheet({ place, data, onClose }: { place?: Place; data: TripData; onClose: () => void }) {
  const { trip, places } = data;
  const last = places[places.length - 1];
  const [name, setName] = useState(place?.name ?? '');
  const [from, setFrom] = useState(place?.from ?? last?.to ?? trip.startDate);
  const [to, setTo] = useState(place?.to ?? trip.endDate);
  const [budget, setBudget] = useState(centsToEurText(place?.budget));
  const [error, setError] = useState('');

  async function save() {
    if (!name.trim()) return setError('Bitte einen Namen eingeben.');
    if (!isValidISODate(from) || !isValidISODate(to) || to < from) return setError('Bitte gültige Daten wählen (bis ≥ von).');
    const budgetCents = parseEurText(budget);
    if (Number.isNaN(budgetCents)) return setError('Budget bitte als Betrag in Euro angeben.');
    await savePlace({
      id: place?.id ?? crypto.randomUUID(),
      tripId: trip.id,
      name: name.trim(),
      from,
      to,
      color: place?.color ?? PLACE_COLORS[places.length % PLACE_COLORS.length]!,
      ...(budgetCents > 0 ? { budget: budgetCents } : {}),
    });
    onClose();
  }

  return (
    <Sheet title={place ? 'Ort bearbeiten' : 'Neuer Ort'} onClose={onClose}>
      <label className="field">
        <span className="field__label">Name</span>
        <input className="input" placeholder="z. B. Bangkok" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="field-row">
        <label className="field">
          <span className="field__label">Von</span>
          <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field">
          <span className="field__label">Bis</span>
          <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <label className="field">
        <span className="field__label">Budget für diesen Ort in € (optional, dein Anteil)</span>
        <input className="input" inputMode="decimal" placeholder="z. B. 600" value={budget} onChange={(e) => setBudget(e.target.value)} />
      </label>
      <p className="hint">Reisetage dürfen sich überschneiden: Am Reisetag zählen Ausgaben zum Ort, an dem du ankommst.</p>
      {error && <p className="error">{error}</p>}
      <button className="btn" onClick={save}>Speichern</button>
      {place && (
        <button
          className="btn btn--danger"
          onClick={async () => {
            if (window.confirm(`Ort „${place.name}“ löschen? Ausgaben bleiben erhalten.`)) {
              await deletePlace(place.id);
              onClose();
            }
          }}
        >
          Ort löschen
        </button>
      )}
    </Sheet>
  );
}
