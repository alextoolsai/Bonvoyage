export type ThemePref = 'light' | 'dark' | 'auto';

const KEY = 'bv-theme';
const BG = { light: '#f4f5f7', dark: '#0d1013' } as const;

/** Stored in localStorage (not IndexedDB) so index.html can apply it before the first paint. */
export function getThemePref(): ThemePref {
  const v = localStorage.getItem(KEY);
  return v === 'dark' || v === 'auto' ? v : 'light';
}

export function resolveTheme(pref: ThemePref, systemDark: boolean): 'light' | 'dark' {
  return pref === 'auto' ? (systemDark ? 'dark' : 'light') : pref;
}

export function applyTheme(pref: ThemePref = getThemePref()): void {
  const systemDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  const theme = resolveTheme(pref, systemDark);
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BG[theme]);
}

export function setThemePref(pref: ThemePref): void {
  localStorage.setItem(KEY, pref);
  applyTheme(pref);
}

/** Follow the iPhone setting live while "auto" is selected. */
export function watchSystemTheme(): void {
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (getThemePref() === 'auto') applyTheme('auto');
  });
}
