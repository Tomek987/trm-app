import type { Basis, Eintrag, Sparte } from './types';

export const BASIS_INFO: Record<Basis, { betrag: string; einheit: string; kurz: string }> = {
  netto: { betrag: 'Jahresbeitrag netto', einheit: '%', kurz: '% vom Netto' },
  monatsbeitrag: { betrag: 'Monatsbeitrag', einheit: 'MB', kurz: 'Monatsbeiträge' },
  bewertungssumme: { betrag: 'Bewertungssumme', einheit: '‰', kurz: '‰ der Bewertungssumme' },
};

/** Muster-Sätze, in der App änderbar. */
export const MUSTER_SPARTEN: Sparte[] = [
  { id: 'sach', name: 'Sach', basis: 'netto', satz: 25, sort: 1 },
  { id: 'kfz', name: 'Kfz', basis: 'netto', satz: 7, sort: 2 },
  { id: 'kranken', name: 'Kranken', basis: 'monatsbeitrag', satz: 6, sort: 3 },
  { id: 'lv', name: 'Leben (LV)', basis: 'bewertungssumme', satz: 32, sort: 4 },
  { id: 'unfall', name: 'Unfall', basis: 'netto', satz: 25, sort: 5 },
  { id: 'rechtsschutz', name: 'Rechtsschutz', basis: 'netto', satz: 25, sort: 6 },
];

const TEILER: Record<Basis, number> = { netto: 100, monatsbeitrag: 1, bewertungssumme: 1000 };

/** Betrag und Ergebnis in Cent; gerechnet wird mit ganzen Zahlen, damit nichts durch Rundung verrutscht. */
export function berechneProvision(betrag: number, satz: number, basis: Basis): number {
  return Math.round((betrag * Math.round(satz * 1000)) / (1000 * TEILER[basis]));
}

/** Provision eines Eintrags mit den Regeln für Altbestand. */
export function provisionFuer(e: Pick<Eintrag, 'betrag' | 'satz' | 'basis' | 'altbestand'>): number {
  return e.altbestand ? 0 : berechneProvision(e.betrag, e.satz, e.basis);
}

export interface Summe {
  anzahl: number;
  /** Jahresbeiträge in Cent (Monatsbeiträge × 12) */
  beitrag: number;
  /** Bewertungssummen in Cent, bewusst nicht mit Beiträgen vermischt */
  bewertungssumme: number;
  provision: number;
  ausgezahlt: number;
}

export function summiere(eintraege: Eintrag[]): Summe {
  const s: Summe = { anzahl: 0, beitrag: 0, bewertungssumme: 0, provision: 0, ausgezahlt: 0 };
  for (const e of eintraege) {
    s.anzahl += 1;
    if (e.basis === 'bewertungssumme') s.bewertungssumme += e.betrag;
    else s.beitrag += e.basis === 'monatsbeitrag' ? e.betrag * 12 : e.betrag;
    s.provision += e.provision;
    if (e.status === 'ausgezahlt') s.ausgezahlt += e.provision;
  }
  return s;
}

/** Neugeschäft im Zeitraum; `zeitraum` ist "2026" oder "2026-12". */
export function neugeschaeft(eintraege: Eintrag[], zeitraum: string): Eintrag[] {
  return eintraege.filter((e) => !e.altbestand && e.status !== 'storniert' && e.datum.startsWith(`${zeitraum}-`));
}

/** Laufende Verträge: policiert oder ausgezahlt, inklusive Altbestand. */
export function bestand(eintraege: Eintrag[]): Eintrag[] {
  return eintraege.filter((e) => e.status === 'policiert' || e.status === 'ausgezahlt');
}

export function nachSparte(eintraege: Eintrag[], sparten: Sparte[]): { sparte: Sparte; summe: Summe }[] {
  return sparten.map((sparte) => ({ sparte, summe: summiere(eintraege.filter((e) => e.sparteId === sparte.id)) }));
}
