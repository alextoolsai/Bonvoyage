const paths = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h5v-6h4v6h5V9.5" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  pie: <><path d="M12 3a9 9 0 1 0 9 9h-9z" /><path d="M15 3.5A8.9 8.9 0 0 1 20.5 9H15z" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.7-3.6 3.3-5.5 6.5-5.5s5.8 1.9 6.5 5.5" /><path d="M15.5 4.8a3.5 3.5 0 0 1 0 6.4M17.5 14.8c2 .6 3.4 2.3 4 5.2" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  chevron: <path d="m9 5 7 7-7 7" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  backspace: <><path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z" /><path d="m12 9.5 5 5M17 9.5l-5 5" /></>,
  warning: <><path d="M12 3.5 2.5 20h19z" /><path d="M12 10v4.5M12 17.2v.3" /></>,
  trash: <><path d="M4 7h16M9.5 7V4.5h5V7M6 7l1 13h10l1-13" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  gear: <><path d="M18.99 10.29 L21.20 10.61 L21.20 13.39 L18.99 13.71 L18.16 15.74 L19.48 17.52 L17.52 19.48 L15.74 18.16 L13.71 18.99 L13.39 21.20 L10.61 21.20 L10.29 18.99 L8.26 18.16 L6.48 19.48 L4.52 17.52 L5.84 15.74 L5.01 13.71 L2.80 13.39 L2.80 10.61 L5.01 10.29 L5.84 8.26 L4.52 6.48 L6.48 4.52 L8.26 5.84 L10.29 5.01 L10.61 2.80 L13.39 2.80 L13.71 5.01 L15.74 5.84 L17.52 4.52 L19.48 6.48 L18.16 8.26Z" /><circle cx="12" cy="12" r="3" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.8v.3" /></>,
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, className, strokeWidth = 1.9 }: { name: IconName; className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
