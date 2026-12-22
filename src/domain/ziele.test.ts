import { expect, it } from 'vitest';
import type { Eintrag } from './types';
import { achsenMax, monatsSummen, zielFuer } from './ziele';

const e = (datum: string, provision: number, x: Partial<Eintrag> = {}): Eintrag => ({ datum, provision, sparteId: 'kfz', brutto: 1, steuer: 0, betrag: 1, satz: 7, basis: 'netto', status: 'policiert', altbestand: false, gesellschaft: '', kunde: 1, notiz: '', ...x });

it('Jahresziel: eigenes oder zwölfmal Monatsziel', () => {
  expect(zielFuer({ monat: 500000 }, '2026-12')).toBe(500000);
  expect(zielFuer({ monat: 500000 }, '2026')).toBe(6000000);
  expect(zielFuer({ monat: 500000, jahr: 7000000 }, '2026')).toBe(7000000);
  expect(zielFuer({ jahr: 7000000 }, '2026-12')).toBeUndefined();
  expect(zielFuer({}, '2026')).toBeUndefined();
});

it('Monatssummen ohne Storno, Altverträge und andere Jahre', () => {
  const m = monatsSummen([e('2026-01-31', 100), e('2026-12-01', 200), e('2026-12-31', 300), e('2025-12-31', 900), e('2026-02-01', 900, { status: 'storniert' }), e('2026-02-01', 900, { altbestand: true })], '2026');
  expect(m.map((s) => s.provision)).toEqual([100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 500]);
});

it('Achsenende', () => {
  expect(achsenMax(0, 2)).toBe(2);
  expect(achsenMax(3, 2)).toBe(4);
  expect(achsenMax(5000, 2)).toBe(6000);
  expect(achsenMax(9100, 2)).toBe(10000);
  expect(achsenMax(1000, 2)).toBe(1000);
});
