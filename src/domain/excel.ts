import { strToU8, zipSync } from 'fflate';
import { kundeText } from './format';
import { BASIS_INFO, SACH_ARTEN } from './provision';
import type { Eintrag, Sparte } from './types';

type Zelle = { text: string } | { zahl: number; stil: number };
// Zellformate, Reihenfolge wie cellXfs in STYLES
const ZAHL = 0, KOPFZEILE = 1, EURO = 2, DATUM = 3, TEXT = 4;

const SPALTEN: [string, number][] = [
  ['Datum', 12], ['Kunde', 9], ['Sparte', 16], ['Art', 22], ['Gesellschaft', 22], ['Status', 12], ['Altvertrag', 11],
  ['Beitrag / Summe', 17], ['Berechnet auf', 24], ['Steuer %', 10], ['Grundlage der Provision', 24], ['Satz', 8], ['Provision', 14], ['Frei eingetragen', 16], ['Notiz', 30],
];

const xml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const KOPF = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG = 'http://schemas.openxmlformats.org/package/2006';

const STYLES = `${KOPF}<styleSheet xmlns="${NS}"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/><numFmt numFmtId="165" formatCode="dd\\.mm\\.yyyy"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F2342"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Standard" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/** Excel zählt Tage ab dem 30.12.1899. */
const excelDatum = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000) + 25_569;

function zeile(e: Eintrag, sparten: Sparte[]): Zelle[] {
  const t = (text: string): Zelle => ({ text });
  const n = (zahl: number, stil: number): Zelle => ({ zahl, stil });
  return [
    n(excelDatum(e.datum), DATUM), t(kundeText(e.kunde)), t(sparten.find((s) => s.id === e.sparteId)?.name ?? ''), t(e.art ? SACH_ARTEN[e.art].name : ''),
    t(e.gesellschaft), t(e.status), t(e.altbestand ? 'ja' : 'nein'), n(e.brutto / 100, EURO), t(BASIS_INFO[e.basis].kurz), n(e.steuer, ZAHL),
    n(e.betrag / 100, EURO), n(e.satz, ZAHL), n(e.provision / 100, EURO), t(e.manuell ? 'ja' : 'nein'), t(e.notiz),
  ];
}

/** Erstellt eine .xlsx-Datei mit einem Vertrag pro Zeile, nach Datum sortiert. */
export function excelDatei(eintraege: Eintrag[], sparten: Sparte[]): Uint8Array {
  const texte = new Map<string, number>();
  const nr = (s: string) => { if (!texte.has(s)) texte.set(s, texte.size); return texte.get(s)!; };
  const spalte = (i: number) => String.fromCharCode(65 + i);
  const zellen = (z: Zelle[], r: number, kopf = false) => `<row r="${r}">${z.map((c, i) => 'text' in c
    ? (c.text ? `<c r="${spalte(i)}${r}" t="s" s="${kopf ? KOPFZEILE : TEXT}"><v>${nr(c.text)}</v></c>` : '')
    : `<c r="${spalte(i)}${r}" s="${c.stil}"><v>${c.zahl}</v></c>`).join('')}</row>`;
  const sortiert = [...eintraege].sort((a, b) => a.datum.localeCompare(b.datum) || (a.id ?? 0) - (b.id ?? 0));
  const rows = [zellen(SPALTEN.map(([text]) => ({ text })), 1, true), ...sortiert.map((e, i) => zellen(zeile(e, sparten), i + 2))].join('');
  const bereich = `A1:${spalte(SPALTEN.length - 1)}${sortiert.length + 1}`;
  const sheet = `${KOPF}<worksheet xmlns="${NS}"><dimension ref="${bereich}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${SPALTEN.map(([, w], i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData><autoFilter ref="${bereich}"/></worksheet>`;
  const dateien: Record<string, string> = {
    '[Content_Types].xml': `${KOPF}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>`,
    '_rels/.rels': `${KOPF}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${KOPF}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets><sheet name="Verträge" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${KOPF}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId3" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
    'xl/styles.xml': STYLES,
    'xl/worksheets/sheet1.xml': sheet,
    'xl/sharedStrings.xml': `${KOPF}<sst xmlns="${NS}" uniqueCount="${texte.size}">${[...texte.keys()].map((s) => `<si><t xml:space="preserve">${xml(s)}</t></si>`).join('')}</sst>`,
  };
  return zipSync(Object.fromEntries(Object.entries(dateien).map(([k, v]) => [k, strToU8(v)])));
}
