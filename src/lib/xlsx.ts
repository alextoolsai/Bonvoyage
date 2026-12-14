import { makeZip } from './zip';

/** Small .xlsx writer: inline strings, numbers, formulas, named cell styles. No library needed. */

export interface CellStyle {
  bold?: boolean;
  size?: number;
  /** Text colour, hex without # (e.g. "0F766E"). */
  color?: string;
  fill?: string;
  numFmt?: string;
  border?: 'top' | 'bottom' | 'both';
  /** Colour of the border, hex without #. */
  borderColor?: string;
  align?: 'left' | 'center' | 'right';
  wrap?: boolean;
  indent?: number;
}

export type CellValue = string | number | null | undefined;
export interface Cell { v?: CellValue; f?: string; s?: string }
export type CellInput = Cell | CellValue;

export interface SheetDef {
  name: string;
  rows: CellInput[][];
  /** Column widths in characters. */
  cols?: number[];
  /** Number of rows that stay visible while scrolling. */
  freezeRows?: number;
  autoFilter?: string;
  merges?: string[];
  /** Row heights in points, by 0-based row index. */
  heights?: Record<number, number>;
}

const FONT = 'Arial';

export function colName(i: number): string {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

export function cellRef(col: number, row: number): string {
  return `${colName(col)}${row + 1}`;
}

/** Excel date serial (days since 30.12.1899) for an ISO date "YYYY-MM-DD". */
export function excelDate(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round((Date.UTC(y!, m! - 1, d!) - Date.UTC(1899, 11, 30)) / 86400000);
}

export function xmlEscape(s: string): string {
  return s
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function stylesXml(names: string[], defs: Record<string, CellStyle>) {
  const fonts: string[] = [];
  const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  const borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
  const numFmts: string[] = [];
  const xfs: string[] = [];
  const idx = (list: string[], xml: string) => {
    const i = list.indexOf(xml);
    return i >= 0 ? i : list.push(xml) - 1;
  };
  for (const name of ['', ...names]) {
    const d = defs[name] ?? {};
    const font = idx(fonts, `<font>${d.bold ? '<b/>' : ''}<sz val="${d.size ?? 11}"/><color rgb="FF${d.color ?? '111418'}"/><name val="${FONT}"/><family val="2"/></font>`);
    const fill = d.fill ? idx(fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${d.fill}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const line = `<color rgb="FF${d.borderColor ?? 'D5DADF'}"/>`;
    const border = d.border
      ? idx(borders, `<border><left/><right/>${d.border !== 'bottom' ? `<top style="thin">${line}</top>` : '<top/>'}${d.border !== 'top' ? `<bottom style="thin">${line}</bottom>` : '<bottom/>'}<diagonal/></border>`)
      : 0;
    let fmt = 0;
    if (d.numFmt) {
      const i = numFmts.indexOf(d.numFmt);
      fmt = 164 + (i >= 0 ? i : numFmts.push(d.numFmt) - 1);
    }
    const align = d.align || d.wrap || d.indent
      ? `<alignment vertical="center"${d.align ? ` horizontal="${d.align}"` : ''}${d.wrap ? ' wrapText="1"' : ''}${d.indent ? ` indent="${d.indent}"` : ''}/>`
      : '<alignment vertical="center"/>';
    xfs.push(`<xf numFmtId="${fmt}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${align}</xf>`);
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="${numFmts.length}">${numFmts.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${xmlEscape(f)}"/>`).join('')}</numFmts>
<fonts count="${fonts.length}">${fonts.join('')}</fonts>
<fills count="${fills.length}">${fills.join('')}</fills>
<borders count="${borders.length}">${borders.join('')}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Standard" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

function sheetXml(sheet: SheetDef, styleIndex: (name?: string) => number) {
  const rows = sheet.rows.map((row, r) => {
    const cells = row.map((input, c) => {
      const cell: Cell = input !== null && typeof input === 'object' ? input : { v: input };
      const s = styleIndex(cell.s);
      const ref = cellRef(c, r);
      const sAttr = s ? ` s="${s}"` : '';
      if (cell.f) {
        const cached = typeof cell.v === 'number' && Number.isFinite(cell.v) ? `<v>${cell.v}</v>` : '';
        return `<c r="${ref}"${sAttr}><f>${xmlEscape(cell.f)}</f>${cached}</c>`;
      }
      if (typeof cell.v === 'number' && Number.isFinite(cell.v)) return `<c r="${ref}"${sAttr}><v>${cell.v}</v></c>`;
      if (typeof cell.v === 'string' && cell.v !== '') return `<c r="${ref}"${sAttr} t="inlineStr"><is><t xml:space="preserve">${xmlEscape(cell.v)}</t></is></c>`;
      return s ? `<c r="${ref}"${sAttr}/>` : '';
    }).join('');
    const h = sheet.heights?.[r];
    return `<row r="${r + 1}"${h ? ` ht="${h}" customHeight="1"` : ''}>${cells}</row>`;
  }).join('');
  const freeze = sheet.freezeRows
    ? `<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${sheet.freezeRows}" topLeftCell="A${sheet.freezeRows + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : '<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>';
  const cols = sheet.cols?.length ? `<cols>${sheet.cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
  const merges = sheet.merges?.length ? `<mergeCells count="${sheet.merges.length}">${sheet.merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
${freeze}<sheetFormatPr defaultRowHeight="20" customHeight="1"/>${cols}<sheetData>${rows}</sheetData>${sheet.autoFilter ? `<autoFilter ref="${sheet.autoFilter}"/>` : ''}${merges}
<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
}

/** Builds the .xlsx file. Sheet names must be unique and ≤ 31 characters. */
export function buildXlsx(sheets: SheetDef[], styles: Record<string, CellStyle>): Uint8Array<ArrayBuffer> {
  const names = Object.keys(styles);
  const styleIndex = (name?: string) => (name ? names.indexOf(name) + 1 : 0);
  const enc = new TextEncoder();
  const file = (name: string, text: string) => ({ name, data: enc.encode(text) });
  const filterNames = sheets
    .map((s, i) => (s.autoFilter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xmlEscape(s.name.replace(/'/g, "''"))}'!${s.autoFilter.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')}</definedName>` : ''))
    .join('');
  return makeZip([
    file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`),
    file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${xmlEscape(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${filterNames ? `<definedNames>${filterNames}</definedNames>` : ''}</workbook>`),
    file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    file('xl/styles.xml', stylesXml(names, styles)),
    ...sheets.map((s, i) => file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s, styleIndex))),
  ]);
}
