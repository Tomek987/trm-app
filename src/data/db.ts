import Dexie, { type Table } from 'dexie';
import { normal, satzFuer, type Sondersatz } from '../domain/gesellschaften';
import type { Ziele } from '../domain/ziele';
import { ergaenzeEintrag, ergaenzeSparte, MUSTER_SPARTEN, nettoAus, provisionFuer, steuerFuer } from '../domain/provision';
import { ARTEN, STATUS, type Art, type Eintrag, type Sparte, type Status } from '../domain/types';

export interface Meta { key: string; value: unknown }

/** Angefangener Eintrag, so wie er im Formular steht. */
export interface Entwurf {
  datum: string;
  sparteId: string;
  art?: Art;
  betrag: string;
  /** Frei eingetragene Provision; fehlt, wenn automatisch gerechnet wird */
  manuell?: string;
  status: Status;
  altbestand: boolean;
  gesellschaft: string;
  /** Nummer eines bestehenden Kunden; null = neuer Kunde mit automatischer Nummer */
  kunde: string | null;
  notiz: string;
}

/** Lokale Datenbank im Browser (IndexedDB). Nichts verlässt das Gerät. */
class TrmDB extends Dexie {
  sparten!: Table<Sparte, string>;
  eintraege!: Table<Eintrag, number>;
  meta!: Table<Meta, string>;

  constructor() {
    super('trm-app');
    this.version(1).stores({ sparten: 'id, sort', eintraege: '++id, datum, sparteId', meta: 'key' });
    // Version 2: Eingabe brutto, Versicherungsteuer je Sparte und Eintrag
    this.version(2).stores({}).upgrade(async (tx) => {
      await tx.table('sparten').toCollection().modify((s) => { Object.assign(s, ergaenzeSparte(s)); });
      await tx.table('eintraege').toCollection().modify((e) => { Object.assign(e, ergaenzeEintrag(e)); });
    });
    this.on('populate', (tx) => { void tx.table('sparten').bulkAdd(MUSTER_SPARTEN); });
  }
}

export const db = new TrmDB();

/** Bittet den Browser, die Daten dauerhaft zu behalten. */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}

/** Setzt oder entfernt ein einzelnes Ziel. */
export async function setZiel(art: keyof Ziele, cent: number | undefined): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    const z: Ziele = { ...(await getMeta<Ziele>('ziele')) };
    if (cent) z[art] = cent;
    else delete z[art];
    await setMeta('ziele', z);
  });
}

export async function getSondersaetze(): Promise<Sondersatz[]> {
  return (await getMeta<Sondersatz[]>('sondersaetze')) ?? [];
}

/** Legt einen Sondersatz an oder ersetzt ihn; ohne Satz wird er gelöscht. */
export async function setSondersatz(x: Omit<Sondersatz, 'satz'> & { satz?: number }): Promise<void> {
  await db.transaction('rw', db.meta, async () => {
    const liste = await getSondersaetze();
    const i = liste.findIndex((y) => y.sparteId === x.sparteId && normal(y.gesellschaft) === normal(x.gesellschaft));
    if (x.satz === undefined) { if (i >= 0) liste.splice(i, 1); }
    else if (i >= 0) liste[i] = { ...liste[i], satz: x.satz };
    else liste.push({ gesellschaft: x.gesellschaft, sparteId: x.sparteId, satz: x.satz });
    await setMeta('sondersaetze', liste);
  });
}

export async function sparteLoeschen(id: string): Promise<void> {
  await db.transaction('rw', db.sparten, db.meta, async () => {
    await db.sparten.delete(id);
    await setMeta('sondersaetze', (await getSondersaetze()).filter((x) => x.sparteId !== id));
  });
}

/** Nächste freie Kundennummer. Nummern gelöschter Einträge werden nicht neu vergeben. */
export async function naechsteKundennummer(): Promise<number> {
  let max = (await getMeta<number>('letzteKundennummer')) ?? 0;
  await db.eintraege.each((e) => { max = Math.max(max, e.kunde); });
  return max + 1;
}

/** Legt den Eintrag an und entfernt den Entwurf in einem Schritt. Ohne Kunde wird die nächste Nummer vergeben. */
export async function eintragAnlegen(e: Omit<Eintrag, 'kunde'> & { kunde?: number }): Promise<number> {
  return db.transaction('rw', db.eintraege, db.meta, async () => {
    const kunde = e.kunde ?? (await naechsteKundennummer());
    await db.eintraege.add({ ...e, kunde });
    await setMeta('letzteKundennummer', Math.max(kunde, (await getMeta<number>('letzteKundennummer')) ?? 0));
    await db.meta.delete('entwurf');
    return kunde;
  });
}

/** Rechnet alle Einträge einer Sparte aus dem Bruttobetrag mit aktuellem Satz und aktueller Steuer neu. */
export async function neuBerechnen(sparteId: string): Promise<number> {
  return db.transaction('rw', db.sparten, db.eintraege, db.meta, async () => {
    const sp = await db.sparten.get(sparteId);
    if (!sp) return 0;
    const sonder = await getSondersaetze();
    return db.eintraege.where('sparteId').equals(sparteId).modify((e) => {
      e.satz = satzFuer(sp, e.gesellschaft, sonder);
      e.basis = sp.basis;
      e.steuer = steuerFuer(sp, e.art);
      e.betrag = nettoAus(e.brutto, e.steuer);
      if (!e.manuell) e.provision = provisionFuer(e);
    });
  });
}

export interface Backup {
  app: 'trm-app';
  version: 1;
  exportedAt: string;
  sparten: Sparte[];
  eintraege: Eintrag[];
  entwurf?: Entwurf;
  letzteKundennummer: number;
  ziele?: Ziele;
  sondersaetze?: Sondersatz[];
}

/** Der Zugangscode ist absichtlich nicht im Backup. */
export async function exportBackup(): Promise<Backup> {
  return db.transaction('r', db.sparten, db.eintraege, db.meta, async () => ({
    app: 'trm-app' as const,
    version: 1 as const,
    exportedAt: new Date().toISOString(),
    sparten: await db.sparten.toArray(),
    eintraege: await db.eintraege.toArray(),
    entwurf: await getMeta<Entwurf>('entwurf'),
    letzteKundennummer: (await naechsteKundennummer()) - 1,
    ziele: await getMeta<Ziele>('ziele'),
    sondersaetze: await getSondersaetze(),
  }));
}

export function pruefeBackup(x: unknown): Backup {
  const roh = x as Backup | null;
  if (roh?.app !== 'trm-app' || roh.version !== 1 || !Array.isArray(roh.sparten) || !Array.isArray(roh.eintraege)) {
    throw new Error('Das ist keine TRM-Sicherung.');
  }
  const b: Backup = { ...roh, sparten: roh.sparten.map(ergaenzeSparte), eintraege: roh.eintraege.map(ergaenzeEintrag) };
  const basis = ['netto', 'monatsbeitrag', 'bewertungssumme'];
  const num = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const ids = new Set(b.sparten.map((s) => s.id));
  const ziele = b.ziele ?? {};
  const sonder = b.sondersaetze ?? [];
  const ok =
    Array.isArray(sonder) && sonder.every((x) => typeof x.gesellschaft === 'string' && ids.has(x.sparteId) && num(x.satz)) &&
    typeof ziele === 'object' && [ziele.monat, ziele.jahr].every((n) => n === undefined || num(n)) &&
    Number.isInteger(b.letzteKundennummer) && b.letzteKundennummer >= 0 &&
    b.sparten.every((s) => typeof s.id === 'string' && typeof s.name === 'string' && basis.includes(s.basis) && num(s.satz) && num(s.steuer) && num(s.sort)) &&
    b.eintraege.every((e) =>
      num(e.id) && Number.isInteger(e.kunde) && e.kunde > 0 && /^\d{4}-\d{2}-\d{2}$/.test(e.datum) && ids.has(e.sparteId) && num(e.betrag) && num(e.brutto) && num(e.steuer) && num(e.satz) && num(e.provision) &&
      basis.includes(e.basis) && STATUS.includes(e.status) && (e.art === undefined || ARTEN.includes(e.art)) && typeof e.altbestand === 'boolean' && (e.manuell === undefined || typeof e.manuell === 'boolean') &&
      [e.gesellschaft, e.notiz].every((t) => typeof t === 'string'));
  if (!ok) throw new Error('Die Sicherung ist beschädigt. Es wurde nichts geändert.');
  return b;
}

export async function importBackup(b: Backup): Promise<void> {
  await db.transaction('rw', db.sparten, db.eintraege, db.meta, async () => {
    await Promise.all([db.sparten.clear(), db.eintraege.clear(), db.meta.delete('entwurf')]);
    await db.sparten.bulkAdd(b.sparten);
    await db.eintraege.bulkAdd(b.eintraege);
    await setMeta('letzteKundennummer', b.letzteKundennummer);
    if (b.sondersaetze) await setMeta('sondersaetze', b.sondersaetze);
    if (b.ziele) await setMeta('ziele', b.ziele);
    if (b.entwurf) await setMeta('entwurf', b.entwurf);
  });
}

/** Löscht alles inklusive Zugangscode und stellt die Muster-Sätze wieder her. */
export async function allesLoeschen(): Promise<void> {
  await db.transaction('rw', db.sparten, db.eintraege, db.meta, async () => {
    await Promise.all([db.sparten.clear(), db.eintraege.clear(), db.meta.clear()]);
    await db.sparten.bulkAdd(MUSTER_SPARTEN);
  });
}
