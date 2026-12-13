import { useState } from 'react';
import { setSetting, SETTING_HOME } from '../db/repo';
import type { LatLon } from '../lib/geo';
import type { HomePlace } from '../lib/types';
import { LocationField } from './LocationField';
import { Sheet } from './Sheet';

/** Home town for the map (start and end of the journey). Only the city, stored on this device. */
export function HomeSheet({ home, onClose }: { home?: HomePlace; onClose: () => void }) {
  const [name, setName] = useState(home?.name ?? '');
  const [at, setAt] = useState<LatLon | undefined>(home ? { lat: home.lat, lon: home.lon } : undefined);
  return (
    <Sheet title="Zuhause" onClose={onClose}>
      <p className="hint" style={{ margin: '-6px 4px 12px' }}>Start- und Endpunkt deiner Reisen auf der Karte. Nur die Stadt, keine Adresse – bleibt auf diesem Gerät.</p>
      <label className="field">
        <span className="field__label">Stadt</span>
        <input className="input" placeholder="z. B. München" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <LocationField seed={name} value={at} onChange={setAt} />
      <button
        className="btn"
        disabled={!name.trim() || !at}
        onClick={async () => {
          await setSetting(SETTING_HOME, { name: name.trim(), lat: at!.lat, lon: at!.lon } satisfies HomePlace);
          onClose();
        }}
      >
        Speichern
      </button>
      {home && (
        <button className="btn btn--danger" onClick={async () => { await setSetting(SETTING_HOME, null); onClose(); }}>
          Zuhause entfernen
        </button>
      )}
    </Sheet>
  );
}
