import { describe, expect, it } from 'vitest';
import { parseBetrag, parseSatz, verschiebe, zeitraumText } from './format';
import { berechneProvision, bestand, MUSTER_SPARTEN, nachSparte, nettoAus, neugeschaeft, provisionFuer, steuerFuer, summiere } from './provision';
import type { Eintrag } from './types';

const e = (sparteId: string, betrag: number, x: Partial<Eintrag> = {}): Eintrag => {
  const s = MUSTER_SPARTEN.find((y) => y.id === sparteId)!;
  const r = { datum: '2026-12-10', sparteId, brutto: betrag, steuer: 0, betrag, satz: s.satz, basis: s.basis, status: 'policiert' as const, altbestand: false, gesellschaft: '', kunde: 1, notiz: '', provision: 0, ...x };
  return { ...r, provision: provisionFuer(r) };
};

describe('Provision mit Muster-Sätzen', () => {
  it.each([
    ['sach', 40000, 10000], ['kfz', 60000, 4200], ['kranken', 50000, 300000],
    ['lv', 5000000, 160000], ['unfall', 20000, 5000], ['rechtsschutz', 30000, 7500],
  ])('%s: %i Cent → %i Cent', (id, betrag, soll) => expect(e(id, betrag).provision).toBe(soll));
  it('zieht die Versicherungsteuer aus dem Brutto heraus', () => {
    expect(nettoAus(11900, 19)).toBe(10000);
    expect(nettoAus(11634, 16.34)).toBe(10000);
    expect(nettoAus(40000, 19)).toBe(33613);
    expect(nettoAus(50000, 0)).toBe(50000);
    expect(berechneProvision(nettoAus(47600, 19), 25, 'netto')).toBe(10000);
  });
  it('nimmt bei Sach die Steuer der Art, sonst die der Sparte', () => {
    const [sach, kfz] = MUSTER_SPARTEN;
    expect([steuerFuer(sach), steuerFuer(sach, 'hausrat'), steuerFuer(sach, 'wohngebaeude'), steuerFuer(sach, 'feuer')]).toEqual([19, 16.15, 16.34, 13.2]);
    expect(steuerFuer(kfz, 'hausrat')).toBe(19);
    expect(berechneProvision(nettoAus(50000, 16.34), 25, 'netto')).toBe(10744);
  });
  it('rundet kaufmännisch auf Cent', () => {
    expect(berechneProvision(150, 7, 'netto')).toBe(11);
    expect(berechneProvision(12345, 7.125, 'netto')).toBe(880);
  });
});

describe('Auswertung', () => {
  const liste = [
    e('sach', 40000, { status: 'ausgezahlt' }), e('kranken', 50000, { status: 'beantragt' }), e('lv', 5000000),
    e('kfz', 60000, { status: 'storniert' }), e('sach', 10000, { altbestand: true, datum: '2020-01-01' }), e('unfall', 20000, { datum: '2025-12-31' }),
  ];
  it('Zeitraum ohne Storno und Altbestand', () => {
    expect(summiere(neugeschaeft(liste, '2026-12'))).toEqual({ anzahl: 3, brutto: 640000, beitrag: 640000, bewertungssumme: 5000000, provision: 470000, ausgezahlt: 10000 });
    expect(neugeschaeft(liste, '2025')).toHaveLength(1);
  });
  it('Bestand gesamt und je Sparte, mit Altbestand, ohne offene Anträge', () => {
    expect(bestand(liste)).toHaveLength(4);
    const sach = nachSparte(bestand(liste), MUSTER_SPARTEN)[0].summe;
    expect(sach).toMatchObject({ anzahl: 2, beitrag: 50000, provision: 10000 });
  });
});

describe('Eingaben', () => {
  it('Beträge auf Deutsch', () => {
    expect(parseBetrag('50.000')).toBe(5000000);
    expect(parseBetrag('1.234,56 €')).toBe(123456);
    expect(parseBetrag('12.5')).toBe(1250);
    expect(parseBetrag('19,99')).toBe(1999);
    for (const x of ['', 'abc', '1,234', '1.2.3', '-5']) expect(parseBetrag(x)).toBeUndefined();
  });
  it('Sätze', () => {
    expect(parseSatz('7,125')).toBe(7.125);
    expect(parseSatz('7.125')).toBe(7.125);
    expect(parseSatz('')).toBeUndefined();
  });
  it('Zeitraum über den Jahreswechsel', () => {
    expect(verschiebe('2026-12', 1)).toBe('2027-01');
    expect(verschiebe('2026-01', -1)).toBe('2025-12');
    expect(verschiebe('2026', -1)).toBe('2025');
    expect(zeitraumText('2026-03')).toBe('März 2026');
  });
});
