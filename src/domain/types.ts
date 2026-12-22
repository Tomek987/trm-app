/** Worauf sich der Provisionssatz bezieht. */
export type Basis = 'netto' | 'monatsbeitrag' | 'bewertungssumme';

export const STATUS = ['beantragt', 'policiert', 'ausgezahlt', 'storniert'] as const;
export type Status = (typeof STATUS)[number];

export interface Sparte {
  id: string;
  name: string;
  basis: Basis;
  /** netto: Prozent · monatsbeitrag: Anzahl Monatsbeiträge · bewertungssumme: Promille */
  satz: number;
  /** Versicherungsteuer in Prozent, nur bei Basis netto; sonst 0 */
  steuer: number;
  sort: number;
}

export interface Eintrag {
  id?: number;
  /** JJJJ-MM-TT */
  datum: string;
  sparteId: string;
  /** Eingegebener Betrag in Cent: Jahresbeitrag brutto, Monatsbeitrag oder Bewertungssumme */
  brutto: number;
  /** Versicherungsteuer in Prozent zum Zeitpunkt des Eintrags */
  steuer: number;
  /** Grundlage der Provision in Cent: brutto ohne Versicherungsteuer */
  betrag: number;
  /** Satz und Basis zum Zeitpunkt des Eintrags. Spätere Änderungen wirken nicht rückwirkend. */
  satz: number;
  basis: Basis;
  /** Provision in Cent */
  provision: number;
  status: Status;
  /** Vertrag war schon da: zählt zum Bestand, aber nicht zu Umsatz und Provision. */
  altbestand: boolean;
  gesellschaft: string;
  /** Fortlaufende Kundennummer ab 1, angezeigt als 0001 */
  kunde: number;
  notiz: string;
}
