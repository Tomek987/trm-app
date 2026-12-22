import { expect, it } from 'vitest';
import { normal, satzFuer, VERSICHERER, vorschlaege } from './gesellschaften';
import { MUSTER_SPARTEN } from './provision';

it('Liste ohne Doppelte', () => expect(new Set(VERSICHERER.map(normal)).size).toBe(VERSICHERER.length));

it('schlägt ab dem ersten Buchstaben passende Namen vor', () => {
  expect(vorschlaege('al', [])).toContain('Allianz');
  expect(vorschlaege('nurn', [])).toEqual(['NÜRNBERGER']);
  expect(vorschlaege('bayern', [])).toContain('Versicherungskammer Bayern');
  expect(vorschlaege('a', [])).toEqual(expect.arrayContaining(VERSICHERER.filter((n) => normal(n).startsWith('a'))));
  expect(vorschlaege('  ', [])).toEqual([]);
});

it('merkt sich eigene Namen und zeigt benutzte zuerst', () => {
  expect(vorschlaege('al', ['Alte Leipziger', 'Alpha Makler'])).toEqual(expect.arrayContaining(['Alpha Makler']));
  expect(vorschlaege('al', ['Alte Leipziger'])[0]).toBe('Alte Leipziger');
});

it('Sondersatz nur für passende Gesellschaft und Sparte', () => {
  const [sach, kfz] = MUSTER_SPARTEN;
  const liste = [{ gesellschaft: 'Allianz', sparteId: 'kfz', satz: 9 }];
  expect(satzFuer(kfz, ' allianz', liste)).toBe(9);
  expect(satzFuer(kfz, 'Allianz Direct', liste)).toBe(7);
  expect(satzFuer(kfz, '', liste)).toBe(7);
  expect(satzFuer(sach, 'Allianz', liste)).toBe(25);
});
