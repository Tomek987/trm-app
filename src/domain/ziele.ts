import { neugeschaeft, summiere, type Summe } from './provision';
import type { Eintrag } from './types';

/** Provisionsziele in Cent */
export interface Ziele { monat?: number; jahr?: number }

/** Ziel für "2026" oder "2026-12". Ohne eigenes Jahresziel gilt das Zwölffache des Monatsziels. */
export function zielFuer(z: Ziele, zeitraum: string): number | undefined {
  if (zeitraum.length === 7) return z.monat;
  return z.jahr ?? (z.monat === undefined ? undefined : z.monat * 12);
}

export function monatsSummen(eintraege: Eintrag[], jahr: string): Summe[] {
  return Array.from({ length: 12 }, (_, i) => summiere(neugeschaeft(eintraege, `${jahr}-${String(i + 1).padStart(2, '0')}`)));
}

/** Rundet das Achsenende auf 1, 2, 4, 6, 8 oder 10 mal Zehnerpotenz auf, damit auch die Hälfte glatt ist. */
export function achsenMax(wert: number, minimum: number): number {
  const w = Math.max(wert, minimum);
  const p = 10 ** Math.floor(Math.log10(w));
  return [1, 2, 4, 6, 8, 10].find((n) => n * p >= w)! * p;
}
