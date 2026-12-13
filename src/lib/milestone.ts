import { diffDays, formatShortDate } from './dates';
import { modeLabel, type Route } from './legs';
import type { ISODate, LegSegment, Trip } from './types';

export interface Milestone {
  /** "Heute", "Morgen", "In 3 Tagen", "Sa, 20. Jan." */
  when: string;
  /** "8:30" if known */
  time?: string;
  /** "Bus + Fähre nach Koh Chang" */
  text: string;
  /** "Flug TG 921 · an 14:05" */
  detail?: string;
}

interface Event {
  date: ISODate;
  time?: string;
  text: string;
  segments: LegSegment[];
}

const dateOf = (at?: string) => (at && at.length >= 10 ? at.slice(0, 10) : undefined);
export const timeOf = (at?: string) => (at && at.length >= 16 ? at.slice(11, 16).replace(/^0/, '') : undefined);

/** "Bus 123 · Fähre · an 14:05" from the segments of one journey. */
export function segmentSummary(segments: LegSegment[]): string | undefined {
  const parts = segments
    .map((s) => {
      const n = s.number?.trim();
      if (!n) return '';
      const label = modeLabel(s.mode).split('/')[0]!;
      // "Bus 921" stays as typed, "921" becomes "Bus 921"
      return n.toLowerCase().startsWith(label.toLowerCase()) ? n : `${label} ${n}`;
    })
    .filter(Boolean);
  const stops = segments.slice(0, -1).map((s) => s.to?.trim()).filter(Boolean);
  if (stops.length) parts.push(`über ${stops.join(', ')}`);
  const arrive = timeOf(segments[segments.length - 1]?.arriveAt);
  if (arrive) parts.push(`an ${arrive}`);
  return parts.length ? parts.join(' · ') : undefined;
}

export function relativeDay(date: ISODate, today: ISODate): string {
  const d = diffDays(today, date);
  if (d === 0) return 'Heute';
  if (d === 1) return 'Morgen';
  if (d < 7) return `In ${d} Tagen`;
  const wd = new Date(`${date}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short' });
  return `${wd}, ${formatShortDate(date)}`;
}

/**
 * The next travel event (departure, change of place, journey home) that has not
 * happened yet. `nowTime` is "HH:mm"; events today without a time count until the day ends.
 */
export function nextMilestone(trip: Trip, routes: Route[], today: ISODate, nowTime: string): Milestone | undefined {
  const events: Event[] = [];
  const out = trip.outbound ?? [];
  events.push({ date: dateOf(out[0]?.departAt) ?? trip.startDate, time: timeOf(out[0]?.departAt), text: 'Abreise', segments: out });
  for (const r of routes) {
    const segs = r.leg?.segments ?? [];
    const modes = r.leg?.modes.length ? `${r.leg.modes.map(modeLabel).join(' + ')} ` : '';
    events.push({ date: dateOf(segs[0]?.departAt) ?? r.date, time: timeOf(segs[0]?.departAt), text: `${modes}nach ${r.to.name}`, segments: segs });
  }
  const back = trip.inbound ?? [];
  events.push({ date: dateOf(back[0]?.departAt) ?? trip.endDate, time: timeOf(back[0]?.departAt), text: 'Rückreise', segments: back });

  const pad = (t: string) => t.padStart(5, '0');
  const next = events
    .filter((e) => e.date > today || (e.date === today && (!e.time || pad(e.time) >= nowTime)))
    .sort((a, b) => a.date.localeCompare(b.date) || pad(a.time ?? '99:99').localeCompare(pad(b.time ?? '99:99')))[0];
  if (!next) return undefined;
  return { when: relativeDay(next.date, today), time: next.time, text: next.text, detail: segmentSummary(next.segments) };
}
