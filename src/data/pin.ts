import { db, getMeta, setMeta } from './db';

interface PinDaten { salt: string; hash: string }
interface Sperre { fehler: number; bis: number }

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

async function hashPin(pin: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 200_000 }, key, 256);
  return hex(new Uint8Array(bits));
}

export async function hatPin(): Promise<boolean> {
  return (await getMeta<PinDaten>('pin')) !== undefined;
}

export async function setzePin(pin: string): Promise<void> {
  if (!/^\d{4}$/.test(pin)) throw new Error('Der Code braucht genau 4 Ziffern.');
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await hashPin(pin, salt);
  await db.meta.bulkPut([{ key: 'pin', value: { salt, hash } }, { key: 'sperre', value: { fehler: 0, bis: 0 } }]);
}

/** Restliche Wartezeit in Sekunden nach zu vielen Fehlversuchen. */
export async function wartezeit(jetzt = Date.now()): Promise<number> {
  const s = await getMeta<Sperre>('sperre');
  return Math.max(0, Math.ceil(((s?.bis ?? 0) - jetzt) / 1000));
}

/** Prüft den Code. Ab dem 5. Fehlversuch in Folge gibt es jedes Mal 60 Sekunden Pause. */
export async function pruefePin(pin: string, jetzt = Date.now()): Promise<boolean> {
  if ((await wartezeit(jetzt)) > 0) return false;
  const p = await getMeta<PinDaten>('pin');
  if (!p) return false;
  const ok = (await hashPin(pin, p.salt)) === p.hash;
  const fehler = ok ? 0 : ((await getMeta<Sperre>('sperre'))?.fehler ?? 0) + 1;
  await setMeta('sperre', { fehler, bis: fehler >= 5 ? jetzt + 60_000 : 0 });
  return ok;
}
