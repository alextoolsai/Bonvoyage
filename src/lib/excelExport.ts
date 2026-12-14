import { budgetStatus, budgetTotal } from './budget';
import { describeExpense, sortedExpenses, type ExportContext } from './csv';
import { daysInclusive } from './dates';
import { expenseEur, myEur } from './derive';
import { placeExpenses } from './mapStats';
import { buildXlsx, cellRef, excelDate, type Cell, type CellInput, type CellStyle } from './xlsx';

/** App colours (styles.css), hex without #. */
const C = {
  hero: '0E5A54', heroText: 'CCE9E5', accent: '0F766E', accentStrong: '115E59', soft: 'E3F1EF',
  text: '111418', text2: '5B6470', text3: '8A929C', band: 'F4F5F7', line: 'E3E6EA', white: 'FFFFFF', debt: 'C2410C',
};
const EUR = '#,##0.00 "€";-#,##0.00 "€"';
const EUR0 = '#,##0 "€";-#,##0 "€"';

const BASE: Record<string, CellStyle> = {
  td: {},
  date: { numFmt: 'DD.MM.YYYY', align: 'left' },
  amt2: { numFmt: '#,##0.00' },
  amt0: { numFmt: '#,##0' },
  rate: { numFmt: '0.0000', color: C.text2 },
  eur: { numFmt: EUR },
  eurB: { numFmt: EUR, bold: true },
  pct: { numFmt: '0 %', color: C.text2 },
  muted: { color: C.text2 },
  center: { align: 'center', color: C.text2 },
  wrap: { wrap: true },
};

function styles(): Record<string, CellStyle> {
  const out: Record<string, CellStyle> = {
    title: { bold: true, size: 20, color: C.white, fill: C.hero, indent: 1 },
    subtitle: { size: 11, color: C.heroText, fill: C.hero, indent: 1 },
    section: { bold: true, size: 13, color: C.accentStrong },
    th: { bold: true, color: C.white, fill: C.accent, wrap: true, border: 'bottom', borderColor: C.accentStrong },
    thR: { bold: true, color: C.white, fill: C.accent, wrap: true, align: 'right', border: 'bottom', borderColor: C.accentStrong },
    kpiLabel: { color: C.text2, border: 'bottom', borderColor: C.line },
    kpiValue: { bold: true, size: 13, numFmt: EUR, border: 'bottom', borderColor: C.line },
    kpiPct: { bold: true, size: 13, numFmt: '0 %', border: 'bottom', borderColor: C.line },
    kpiPctWarn: { bold: true, size: 13, numFmt: '0 %', color: C.debt, border: 'bottom', borderColor: C.line },
    kpiNum: { bold: true, size: 13, border: 'bottom', borderColor: C.line, align: 'right' },
    sumLabel: { bold: true, fill: C.soft, border: 'top', borderColor: C.accent },
    sum: { bold: true, fill: C.soft, border: 'top', borderColor: C.accent },
    sumEur: { bold: true, fill: C.soft, numFmt: EUR, border: 'top', borderColor: C.accent },
    sumPct: { bold: true, fill: C.soft, numFmt: '0 %', border: 'top', borderColor: C.accent },
    foot: { size: 9, color: C.text3 },
    eur0: { numFmt: EUR0 },
  };
  for (const [name, d] of Object.entries(BASE)) {
    out[name] = d;
    out[`${name}Z`] = { ...d, fill: C.band };
  }
  return out;
}

/** Zebra stripes: every second row slightly grey, like the cards in the app. */
const z = (name: string, i: number) => (i % 2 ? `${name}Z` : name);
const c = (v: CellInput, s?: string, f?: string): Cell => ({ v: v as Cell['v'], ...(s ? { s } : {}), ...(f ? { f } : {}) });

const MONTHS = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const longDate = (iso: string) => MONTHS.format(new Date(`${iso}T12:00:00`));

/** Excel workbook of a trip: "Übersicht" (key figures, categories, places) and "Ausgaben" (all rows, filterable). */
export function tripToXlsx(ctx: ExportContext, today: string): Uint8Array<ArrayBuffer> {
  const { trip, expenses, categories, persons, places, meId } = ctx;
  const eur = (cents: number) => Math.round(cents) / 100;

  // ---- Übersicht ----
  const total = expenses.reduce((s, e) => s + expenseEur(e, trip), 0);
  const mine = expenses.reduce((s, e) => s + myEur(e, trip, meId), 0);
  const prepaid = expenses.filter((e) => e.isPrepaid).reduce((s, e) => s + myEur(e, trip, meId), 0);
  const budget = budgetTotal(trip);
  const status = budgetStatus(trip, expenses, meId, today);
  const days = daysInclusive(trip.startDate, trip.endDate);
  const who = trip.participantIds.map((id) => (id === meId ? 'Ich' : persons.find((p) => p.id === id)?.name ?? '?')).join(', ');

  const o: CellInput[][] = [];
  const merges: string[] = [];
  const heights: Record<number, number> = {};
  const W = 5; // columns A–E
  const fullRow = (cell: Cell, h?: number) => {
    const r = o.length;
    o.push([cell, ...Array.from({ length: W - 1 }, () => c(null, cell.s))]);
    merges.push(`A${r + 1}:${cellRef(W - 1, r)}`);
    if (h) heights[r] = h;
  };
  fullRow(c(trip.name, 'title'), 36);
  fullRow(c(`${longDate(trip.startDate)} – ${longDate(trip.endDate)} · ${days} Tage · ${who}`, 'subtitle'), 22);
  o.push([]);
  heights[o.length - 1] = 10;

  o.push([c('Auf einen Blick', 'section')]);
  heights[o.length - 1] = 24;
  const kpi = (label: string, value: number | string, style = 'kpiValue') => o.push([c(label, 'kpiLabel'), c(value, style)]);
  kpi('Ausgaben gesamt (alle Personen)', eur(total));
  kpi('Mein Anteil', eur(mine));
  if (prepaid > 0) kpi('davon vorab bezahlt', eur(prepaid));
  if (status.avgPerDay !== undefined) kpi('Ø pro Tag vor Ort (mein Anteil)', eur(status.avgPerDay));
  if (budget > 0) {
    kpi('Budget (mein Anteil)', eur(budget));
    kpi('Budget verbraucht', mine / budget, mine > budget ? 'kpiPctWarn' : 'kpiPct');
  }
  kpi('Erfasste Ausgaben', expenses.length, 'kpiNum');
  o.push([]);

  // By category (my share, incl. prepaid)
  const byCat = new Map<string, number>();
  for (const e of expenses) byCat.set(e.categoryId, (byCat.get(e.categoryId) ?? 0) + myEur(e, trip, meId));
  const cats = [...byCat].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (cats.length) {
    o.push([c('Nach Kategorie', 'section')]);
    heights[o.length - 1] = 24;
    heights[o.length] = 22;
    o.push([c('Kategorie', 'th'), c('Mein Anteil', 'thR'), c('Anteil', 'thR'), c('Budget', 'thR'), c('Übrig', 'thR')]);
    const first = o.length + 1;
    cats.forEach(([id, v], i) => {
      const cat = categories.get(id);
      const b = trip.categoryBudgets?.[id];
      const r = o.length + 1;
      o.push([
        c(`${cat?.emoji ?? ''} ${cat?.name ?? 'Ohne Kategorie'}`.trim(), z('td', i)),
        c(eur(v), z('eur', i)),
        c(mine ? v / mine : 0, z('pct', i)),
        b ? c(eur(b), z('eur', i)) : c(null, z('td', i)),
        b ? c(eur(b - v), z('eur', i), `D${r}-B${r}`) : c(null, z('td', i)),
      ]);
    });
    const last = o.length;
    heights[o.length] = 22;
    o.push([c('Summe', 'sumLabel'), c(eur(mine), 'sumEur', `SUM(B${first}:B${last})`), c(1, 'sumPct'), c(null, 'sum'), c(null, 'sum')]);
    o.push([]);
  }

  // By place (on-site day portions incl. booked nights, without prepaid)
  const sortedPlaces = [...places].sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
  if (sortedPlaces.length) {
    o.push([c('Nach Ort', 'section')]);
    heights[o.length - 1] = 24;
    heights[o.length] = 22;
    o.push([c('Ort', 'th'), c('Mein Anteil', 'thR'), c('Nächte', 'thR'), c('Pro Nacht', 'thR'), c('Budget', 'thR')]);
    const first = o.length + 1;
    sortedPlaces.forEach((p, i) => {
      const v = placeExpenses(p, places, expenses, trip, meId).reduce((s, x) => s + x.eur, 0);
      const nights = Math.max(0, daysInclusive(p.from, p.to) - 1);
      const r = o.length + 1;
      o.push([
        c(`${p.name}  (${p.from.slice(8, 10)}.${p.from.slice(5, 7)}. – ${p.to.slice(8, 10)}.${p.to.slice(5, 7)}.)`, z('td', i)),
        c(eur(v), z('eur', i)),
        c(nights, z('center', i)),
        nights ? c(eur(v / nights), z('eur', i), `B${r}/C${r}`) : c(null, z('td', i)),
        p.budget ? c(eur(p.budget), z('eur', i)) : c(null, z('td', i)),
      ]);
    });
    const last = o.length;
    const placeSum = sortedPlaces.reduce((s, p) => s + placeExpenses(p, places, expenses, trip, meId).reduce((t, x) => t + x.eur, 0), 0);
    heights[o.length] = 22;
    o.push([c('Summe vor Ort', 'sumLabel'), c(eur(placeSum), 'sumEur', `SUM(B${first}:B${last})`), c(null, 'sum'), c(null, 'sum'), c(null, 'sum')]);
    o.push([]);
  }
  o.push([c(`Erstellt mit BonVoyage am ${longDate(today)} · Beträge in Euro, umgerechnet mit den Kursen der einzelnen Ausgaben.`, 'foot')]);

  // ---- Ausgaben ----
  const header = ['Datum', 'Beschreibung', 'Kategorie', 'Betrag', 'Währung', 'Kurs (pro 1 €)', 'Betrag €', 'Mein Anteil €', 'Zahlung', 'Vorab', 'Bezahlt von', 'Aufteilung', 'Ort', 'Zeitraum', 'Notiz'];
  const right = new Set([3, 5, 6, 7]);
  const rows: CellInput[][] = [header.map((h, i) => c(h, right.has(i) ? 'thR' : 'th'))];
  const list = sortedExpenses(expenses);
  list.forEach((e, i) => {
    const d = describeExpense(e, ctx, (n, dec) => n.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec }));
    const cat = categories.get(e.categoryId);
    rows.push([
      c(excelDate(e.date), z('date', i)),
      c(e.description, z('td', i)),
      c(`${cat?.emoji ?? ''} ${d.category}`.trim(), z('td', i)),
      c(e.amountMinor / 10 ** d.dec, z(d.dec ? 'amt2' : 'amt0', i)),
      c(e.currency, z('center', i)),
      c(e.rate, z('rate', i)),
      c(eur(expenseEur(e, trip)), z('eur', i)),
      c(eur(myEur(e, trip, meId)), z('eur', i)),
      c(e.paymentMethod === 'card' ? 'Karte' : 'bar', z('muted', i)),
      c(e.isPrepaid ? 'ja' : '', z('center', i)),
      c(d.payer, z('td', i)),
      c(d.split, z('muted', i)),
      c(d.place, z('td', i)),
      c(d.period, z('muted', i)),
      c(e.note, z('wrap', i)),
    ]);
  });
  const n = list.length;
  const sumRow: CellInput[] = header.map(() => c(null, 'sum'));
  sumRow[1] = c(`Summe (${n} ${n === 1 ? 'Ausgabe' : 'Ausgaben'}, folgt dem Filter)`, 'sumLabel');
  sumRow[6] = c(eur(total), 'sumEur', `SUBTOTAL(109,G2:G${n + 1})`);
  sumRow[7] = c(eur(mine), 'sumEur', `SUBTOTAL(109,H2:H${n + 1})`);
  if (n) rows.push(sumRow);

  return buildXlsx(
    [
      { name: 'Übersicht', rows: o, cols: [38, 16, 11, 15, 15], merges, heights },
      { name: 'Ausgaben', rows, cols: [11, 30, 20, 11, 9, 11, 12, 13, 9, 7, 13, 26, 18, 16, 34], freezeRows: 1, autoFilter: n ? `A1:O${n + 1}` : undefined, heights: { 0: 30 } },
    ],
    styles(),
  );
}

export function xlsxFileName(tripName: string, date: string): string {
  const slug = tripName.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'reise';
  return `bonvoyage-${slug}-${date}.xlsx`;
}
