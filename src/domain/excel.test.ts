import { strFromU8, unzipSync } from 'fflate';
import { expect, it } from 'vitest';
import { excelDatei } from './excel';
import { MUSTER_SPARTEN } from './provision';
import type { Eintrag } from './types';

const e: Eintrag = { id: 1, datum: '2026-12-22', sparteId: 'sach', art: 'hausrat', brutto: 50000, steuer: 16.15, betrag: 43048, satz: 25, basis: 'netto', provision: 10762, status: 'policiert', altbestand: false, gesellschaft: 'A & B <GmbH>', kunde: 7, notiz: '=1+1\u0001' };

it('schreibt Beträge als Zahlen, Kundennummern und Notizen als Text', () => {
  const z = unzipSync(excelDatei([e, { ...e, id: 2, datum: '2025-01-01', kunde: 3 }], MUSTER_SPARTEN));
  const blatt = strFromU8(z['xl/worksheets/sheet1.xml']);
  const texte = strFromU8(z['xl/sharedStrings.xml']);
  expect(blatt).toContain('<c r="A2" s="3"><v>45658</v></c>');
  expect(blatt).toContain('<c r="M3" s="2"><v>107.62</v></c>');
  expect(blatt).not.toContain('<f>');
  expect(texte).toContain('>0007<');
  expect(texte).toContain('A &amp; B &lt;GmbH&gt;');
  expect(texte).toContain('>=1+1<');
});
