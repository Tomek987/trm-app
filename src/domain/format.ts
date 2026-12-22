/** "1.234,56", "50.000", "12.5" oder "1234,5" → Cent; ungültig oder leer → undefined */
export function parseBetrag(s: string): number | undefined {
  let t = s.replace(/[\s€]/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d{0,2})?$/.test(t)) t = t.replace(/\./g, '');
  t = t.replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return undefined;
  const cent = Math.round(Number(t) * 100);
  return cent <= 100_000_000_000 ? cent : undefined;
}

/** Provisionssatz: Komma und Punkt sind beide Dezimalzeichen, höchstens drei Nachkommastellen. */
export function parseSatz(s: string): number | undefined {
  const t = s.trim().replace(',', '.');
  if (!/^\d+(\.\d{0,3})?$/.test(t)) return undefined;
  const n = Number(t);
  return n <= 1000 ? n : undefined;
}

export function euro(cent: number): string {
  return (cent / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
}

export function betragText(cent: number): string {
  return (cent / 100).toLocaleString('de-DE', { minimumFractionDigits: cent % 100 ? 2 : 0, maximumFractionDigits: 2 });
}

export function zahl(n: number): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: 3 });
}

/** 1 → "0001" */
export function kundeText(nr: number): string {
  return String(nr).padStart(4, '0');
}

export function parseKunde(s: string): number | undefined {
  return /^\d{1,6}$/.test(s.trim()) && Number(s) > 0 ? Number(s) : undefined;
}

export function heute(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function datumText(iso: string): string {
  const [j, m, t] = iso.split('-');
  return `${t}.${m}.${j}`;
}

const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export function zeitraumText(z: string): string {
  const [j, m] = z.split('-');
  return m ? `${MONATE[Number(m) - 1]} ${j}` : j;
}

/** Verschiebt "2026" um Jahre oder "2026-12" um Monate. */
export function verschiebe(z: string, um: number): string {
  const [j, m] = z.split('-').map(Number);
  if (!m) return String(j + um);
  const n = j * 12 + (m - 1) + um;
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
}
