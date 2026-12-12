import type { TransportMode } from '../lib/types';

// Minimal line pictograms in the style of the tab bar icons.
const paths: Record<TransportMode, React.ReactNode> = {
  flight: <path d="M21 15.5v-1.8l-7.5-4.6V4.3a1.5 1.5 0 0 0-3 0v4.8L3 13.7v1.8l7.5-2.3v4.6l-2 1.5V21l3.5-1 3.5 1v-1.7l-2-1.5v-4.6z" />,
  train: <><rect x="5.5" y="3" width="13" height="14" rx="3" /><path d="M5.5 10.5h13M9 14h.01M15 14h.01M8 21l2-4M16 21l-2-4" /></>,
  bus: <><rect x="4.5" y="3.5" width="15" height="14" rx="2.5" /><path d="M4.5 11h15M8 14.5h.01M16 14.5h.01M7 17.5V20M17 17.5V20" /></>,
  car: <><path d="M4 15.5V12l2-5h12l2 5v3.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" /><path d="M4 12h16M7.5 14h.01M16.5 14h.01M6 16.5V19M18 16.5V19" /></>,
  ferry: <><path d="M3 15l2 4.5h14l2-4.5H3z" /><path d="M6 15V10h12v5M9 10V6.5h6V10M12 6.5V4" /></>,
  scooter: <><circle cx="6" cy="17" r="2.5" /><circle cx="18" cy="17" r="2.5" /><path d="M8.5 17h7l-2-8h-3M13.5 9 15 5h2.5M15.5 17l2.5-4" /></>,
};

export function TransportIcon({ mode, className }: { mode: TransportMode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {paths[mode]}
    </svg>
  );
}
