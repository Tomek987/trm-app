import type { Art, Basis, Eintrag, Sparte } from './types';

export const BASIS_INFO: Record<Basis, { betrag: string; einheit: string; kurz: string }> = {
  netto: { betrag: 'Jahresbeitrag brutto', einheit: '%', kurz: '% vom Netto' },
  monatsbeitrag: { betrag: 'Monatsbeitrag', einheit: 'MB', kurz: 'Monatsbeiträge' },
  bewertungssumme: { betrag: 'Bewertungssumme', einheit: '‰', kurz: '‰ der Bewertungssumme' },
};

/** Regelsatz der Versicherungsteuer. Leben und Kranken sind steuerfrei. */
export const STEUER_STANDARD = 19;

/**
 * Sachverträge mit Feueranteil haben eine kleinere Bemessungsgrundlage (§ 5 VersStG):
 * Hausrat 19 % auf 85 %, Wohngebäude 19 % auf 86 %, Feuer 22 % auf 60 % des Nettobeitrags.
 * Ohne eigenen Wert gilt die Steuer der Sparte.
 */
export const SACH_ARTEN: Record<Art, { name: string; steuer?: number }> = {
  sonstiges: { name: 'Haftpflicht / Sonstiges' },
  hausrat: { name: 'Hausrat', steuer: 16.15 },
  wohngebaeude: { name: 'Wohngebäude', steuer: 16.34 },
  feuer: { name: 'Feuer', steuer: 13.2 },
};

export const hatArten = (sparteId: string): boolean => sparteId === 'sach';

export function steuerFuer(s: Sparte, art: Art = 'sonstiges'): number {
  return (hatArten(s.id) ? SACH_ARTEN[art].steuer : undefined) ?? s.steuer;
}

/** Muster-Sätze, in der App änderbar. */
export const MUSTER_SPARTEN: Sparte[] = [
  { id: 'sach', name: 'Sach', basis: 'netto', satz: 25, steuer: STEUER_STANDARD, sort: 1 },
  { id: 'kfz', name: 'Kfz', basis: 'netto', satz: 7, steuer: STEUER_STANDARD, sort: 2 },
  { id: 'kranken', name: 'Kranken', basis: 'monatsbeitrag', satz: 6, steuer: 0, sort: 3 },
  { id: 'lv', name: 'Leben (LV)', basis: 'bewertungssumme', satz: 32, steuer: 0, sort: 4 },
  { id: 'unfall', name: 'Unfall', basis: 'netto', satz: 25, steuer: STEUER_STANDARD, sort: 5 },
  { id: 'rechtsschutz', name: 'Rechtsschutz', basis: 'netto', satz: 25, steuer: STEUER_STANDARD, sort: 6 },
];

const TEILER: Record<Basis, number> = { netto: 100, monatsbeitrag: 1, bewertungssumme: 1000 };

/** Betrag und Ergebnis in Cent; gerechnet wird mit ganzen Zahlen, damit nichts durch Rundung verrutscht. */
export function berechneProvision(betrag: number, satz: number, basis: Basis): number {
  return Math.round((betrag * Math.round(satz * 1000)) / (1000 * TEILER[basis]));
}

/** Zieht die Versicherungsteuer aus einem Bruttobetrag in Cent heraus. */
export function nettoAus(brutto: number, steuer: number): number {
  return Math.round((brutto * 100_000) / (100_000 + Math.round(steuer * 1000)));
}

/** Ergänzt Daten aus Version 0.2, die noch keine Steuer kannte. Beträge und Provision bleiben unverändert. */
export function ergaenzeSparte(s: Sparte): Sparte {
  return { ...s, steuer: s.steuer ?? (s.basis === 'netto' ? STEUER_STANDARD : 0) };
}
export function ergaenzeEintrag(e: Eintrag): Eintrag {
  return { ...e, brutto: e.brutto ?? e.betrag, steuer: e.steuer ?? 0 };
}

/** Provision eines Eintrags mit den Regeln für Altbestand. */
export function provisionFuer(e: Pick<Eintrag, 'betrag' | 'satz' | 'basis' | 'altbestand'>): number {
  return e.altbestand ? 0 : berechneProvision(e.betrag, e.satz, e.basis);
}

export interface Summe {
  anzahl: number;
  /** Jahresbeiträge brutto in Cent (Monatsbeiträge × 12) */
  brutto: number;
  /** Jahresbeiträge netto in Cent (Monatsbeiträge × 12) */
  beitrag: number;
  /** Bewertungssummen in Cent, bewusst nicht mit Beiträgen vermischt */
  bewertungssumme: number;
  provision: number;
  ausgezahlt: number;
}

export function summiere(eintraege: Eintrag[]): Summe {
  const s: Summe = { anzahl: 0, brutto: 0, beitrag: 0, bewertungssumme: 0, provision: 0, ausgezahlt: 0 };
  for (const e of eintraege) {
    s.anzahl += 1;
    if (e.basis === 'bewertungssumme') s.bewertungssumme += e.betrag;
    else {
      const mal = e.basis === 'monatsbeitrag' ? 12 : 1;
      s.brutto += e.brutto * mal;
      s.beitrag += e.betrag * mal;
    }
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
