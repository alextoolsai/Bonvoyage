/** German names of currencies; `ecb` = the ECB publishes a daily reference rate (automatic rate). */
export const CURRENCY_LIST: { code: string; name: string; ecb: boolean }[] = [
  { code: 'EUR', name: 'Euro', ecb: true },
  { code: 'THB', name: 'Thailändischer Baht', ecb: true },
  { code: 'USD', name: 'US-Dollar', ecb: true },
  { code: 'GBP', name: 'Britisches Pfund', ecb: true },
  { code: 'CHF', name: 'Schweizer Franken', ecb: true },
  { code: 'JPY', name: 'Japanischer Yen', ecb: true },
  { code: 'IDR', name: 'Indonesische Rupiah', ecb: true },
  { code: 'MYR', name: 'Malaysischer Ringgit', ecb: true },
  { code: 'PHP', name: 'Philippinischer Peso', ecb: true },
  { code: 'SGD', name: 'Singapur-Dollar', ecb: true },
  { code: 'VND', name: 'Vietnamesischer Dong', ecb: false },
  { code: 'LKR', name: 'Sri-Lanka-Rupie', ecb: false },
  { code: 'KHR', name: 'Kambodschanischer Riel', ecb: false },
  { code: 'LAK', name: 'Laotischer Kip', ecb: false },
  { code: 'INR', name: 'Indische Rupie', ecb: true },
  { code: 'CNY', name: 'Chinesischer Yuan', ecb: true },
  { code: 'HKD', name: 'Hongkong-Dollar', ecb: true },
  { code: 'KRW', name: 'Südkoreanischer Won', ecb: true },
  { code: 'AUD', name: 'Australischer Dollar', ecb: true },
  { code: 'NZD', name: 'Neuseeland-Dollar', ecb: true },
  { code: 'CAD', name: 'Kanadischer Dollar', ecb: true },
  { code: 'MXN', name: 'Mexikanischer Peso', ecb: true },
  { code: 'BRL', name: 'Brasilianischer Real', ecb: true },
  { code: 'ZAR', name: 'Südafrikanischer Rand', ecb: true },
  { code: 'TRY', name: 'Türkische Lira', ecb: true },
  { code: 'ILS', name: 'Israelischer Schekel', ecb: true },
  { code: 'AED', name: 'VAE-Dirham', ecb: false },
  { code: 'EGP', name: 'Ägyptisches Pfund', ecb: false },
  { code: 'MAD', name: 'Marokkanischer Dirham', ecb: false },
  { code: 'NOK', name: 'Norwegische Krone', ecb: true },
  { code: 'SEK', name: 'Schwedische Krone', ecb: true },
  { code: 'DKK', name: 'Dänische Krone', ecb: true },
  { code: 'ISK', name: 'Isländische Krone', ecb: true },
  { code: 'PLN', name: 'Polnischer Złoty', ecb: true },
  { code: 'CZK', name: 'Tschechische Krone', ecb: true },
  { code: 'HUF', name: 'Ungarischer Forint', ecb: true },
  { code: 'RON', name: 'Rumänischer Leu', ecb: true },
];

/** "Thailändischer Baht"; unknown codes via the browser's own names, else the code itself. */
export function currencyName(code: string): string {
  const known = CURRENCY_LIST.find((c) => c.code === code)?.name;
  if (known) return known;
  try {
    const n = new Intl.DisplayNames(['de'], { type: 'currency' }).of(code);
    if (n && n !== code) return n;
  } catch {
    /* old browser */
  }
  return code;
}

export function hasEcbRate(code: string): boolean {
  return CURRENCY_LIST.find((c) => c.code === code)?.ecb ?? false;
}

/** Search by code or name, e.g. "baht", "thb", "dollar". Known currencies first in list order. */
export function searchCurrencies(query: string): { code: string; name: string }[] {
  const q = query.trim().toLowerCase();
  const list = CURRENCY_LIST.map(({ code, name }) => ({ code, name }));
  if (!q) return list;
  const hits = list.filter((c) => c.code.toLowerCase().startsWith(q) || c.name.toLowerCase().includes(q));
  if (/^[a-z]{3}$/.test(q) && !hits.some((c) => c.code.toLowerCase() === q)) {
    const code = q.toUpperCase();
    const name = currencyName(code);
    if (name !== code) hits.push({ code, name });
  }
  return hits;
}
