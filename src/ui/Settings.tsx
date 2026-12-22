import { useEffect, useRef, useState } from 'react';
import { allesLoeschen, db, exportBackup, getMeta, importBackup, neuBerechnen, pruefeBackup, setMeta, setZiel, sparteLoeschen } from '../data/db';
import { betragText, datumText, euro, heute, parseBetrag, parseSatz, zahl } from '../domain/format';
import { excelDatei } from '../domain/excel';
import { satzFuer, type Sondersatz } from '../domain/gesellschaften';
import { BASIS_INFO, hatArten, SACH_ARTEN, STEUER_STANDARD, steuerFuer } from '../domain/provision';
import type { Ziele } from '../domain/ziele';
import type { Basis, Eintrag, Sparte } from '../domain/types';
import { Sondersaetze } from './Sondersaetze';
import { NeuerPin, PinAbfrage } from './Lock';

/** Öffnet das Teilen-Menü oder lädt die Datei herunter. Liefert false, wenn abgebrochen wurde. */
async function dateiAusgeben(file: File): Promise<boolean> {
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return true; }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return false;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  return true;
}

function Export({ sparten, eintraege }: { sparten: Sparte[]; eintraege: Eintrag[] }) {
  const jahre = [...new Set(eintraege.map((e) => e.datum.slice(0, 4)))].sort().reverse();
  const [wahl, setWahl] = useState('');
  const [msg, setMsg] = useState('');
  const jahr = jahre.includes(wahl) ? wahl : '';
  const liste = eintraege.filter((e) => !jahr || e.datum.startsWith(jahr));
  return (
    <section className="karte">
      <h3>Excel-Export</h3>
      <p className="mini">Eine Zeile pro Vertrag, auch Altverträge und stornierte. In Excel kannst du danach filtern.</p>
      <label className="feld"><span>Zeitraum</span><div><select value={jahr} onChange={(e) => { setWahl(e.target.value); setMsg(''); }}><option value="">Alle Jahre</option>{jahre.map((j) => <option key={j}>{j}</option>)}</select></div></label>
      <button type="button" className="rahmen" disabled={liste.length === 0} onClick={async () => {
        const file = new File([excelDatei(liste, sparten) as Uint8Array<ArrayBuffer>], `trm-vertraege-${jahr || 'alle'}.xlsx`, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        if (await dateiAusgeben(file)) setMsg(`${liste.length} ${liste.length === 1 ? 'Vertrag' : 'Verträge'} exportiert. Die Datei ist nicht mit deinem Code geschützt.`);
      }}>{liste.length ? 'Excel-Datei erstellen' : 'Noch keine Verträge'}</button>
      {msg && <p className="hinweis" role="status">{msg}</p>}
    </section>
  );
}

function ZielFeld({ art, name, wert, platzhalter }: { art: keyof Ziele; name: string; wert?: number; platzhalter: string }) {
  const [text, setText] = useState(wert === undefined ? '' : betragText(wert));
  const ungueltig = text.trim() !== '' && parseBetrag(text) === undefined;
  return (
    <>
      <label className="feld"><span>{name}</span><div><input inputMode="decimal" autoComplete="off" placeholder={platzhalter} value={text} onChange={(e) => {
        const t = e.target.value;
        setText(t);
        const cent = parseBetrag(t);
        if (t.trim() === '' || cent !== undefined) void setZiel(art, cent);
      }} /><b className="euro">€</b></div></label>
      {ungueltig && <p className="fehler">Noch nicht gespeichert: Betrag ist ungültig.</p>}
    </>
  );
}

function SparteZeile({ s, eintraege, sonder }: { sonder: Sondersatz[]; s: Sparte; eintraege: Eintrag[] }) {
  const [text, setText] = useState(zahl(s.satz).replace(/\./g, ''));
  const [steuer, setSteuer] = useState(zahl(s.steuer));
  const [name, setName] = useState(s.name);
  const eigene = eintraege.filter((e) => e.sparteId === s.id);
  const alte = eigene.filter((e) => e.satz !== satzFuer(s, e.gesellschaft, sonder) || e.steuer !== steuerFuer(s, e.art)).length;
  return (
    <div className="satz">
      <div className="satz-reihe">
        <input aria-label="Name der Sparte" value={name} onChange={(e) => { setName(e.target.value); if (e.target.value.trim()) void db.sparten.update(s.id, { name: e.target.value.trim() }); }} />
        <input aria-label={`Satz ${s.name}`} className="zahl" inputMode="decimal" value={text} onChange={(e) => {
          setText(e.target.value);
          const n = parseSatz(e.target.value);
          if (n !== undefined) void db.sparten.update(s.id, { satz: n });
        }} />
      </div>
      <div className="satz-info">
        <small>{BASIS_INFO[s.basis].kurz}</small>
        {eigene.length === 0 && <button type="button" className="link rot klein" onClick={() => { if (confirm(`Sparte „${s.name}“ löschen?`)) void sparteLoeschen(s.id); }}>Löschen</button>}
      </div>
      {s.basis === 'netto' && (
        <label className="satz-reihe steuer"><small>Versicherungsteuer in %{hatArten(s.id) && <><br />Haftpflicht / Sonstiges</>}</small>
          <input className="zahl" aria-label={`Versicherungsteuer ${s.name}`} inputMode="decimal" value={steuer} onChange={(e) => {
            setSteuer(e.target.value);
            const n = parseSatz(e.target.value);
            if (n !== undefined && n <= 100) void db.sparten.update(s.id, { steuer: n });
          }} />
        </label>
      )}
      {hatArten(s.id) && <p className="mini">Fest hinterlegt: {Object.values(SACH_ARTEN).filter((a) => a.steuer).map((a) => `${a.name} ${zahl(a.steuer!)} %`).join(', ')}</p>}
      {(parseSatz(text) === undefined || (parseSatz(steuer) ?? 101) > 100 || !name.trim()) && <p className="fehler">Noch nicht gespeichert: Name, Satz oder Steuer ist ungültig.</p>}
      {alte > 0 && <button type="button" className="link klein" onClick={() => { if (confirm(`${alte} Einträge in „${s.name}“ mit aktuellem Satz und aktueller Steuer neu berechnen? Der eingetragene Beitrag gilt dabei als Brutto.`)) void neuBerechnen(s.id); }}>{alte} mit anderem Satz oder anderer Steuer: neu berechnen</button>}
    </div>
  );
}

export function Settings({ sparten, eintraege, ziele, sonder }: { ziele: Ziele; sonder: Sondersatz[]; sparten: Sparte[]; eintraege: Eintrag[] }) {
  const [stand, setStand] = useState(0);
  const [msg, setMsg] = useState('');
  const [letztes, setLetztes] = useState<string>();
  const [pin, setPin] = useState<'aus' | 'alt' | 'neu'>('aus');
  const [neuName, setNeuName] = useState('');
  const [neuBasis, setNeuBasis] = useState<Basis>('netto');
  const datei = useRef<HTMLInputElement>(null);
  useEffect(() => { void getMeta<string>('letztesBackup').then(setLetztes); }, []);

  async function sichern() {
    const name = `trm-backup-${heute()}.json`;
    const file = new File([JSON.stringify(await exportBackup(), null, 1)], name, { type: 'application/json' });
    if (!(await dateiAusgeben(file))) return;
    await setMeta('letztesBackup', heute());
    setLetztes(heute());
    setMsg('Backup erstellt. Bewahre die Datei sicher auf, sie ist nicht mit deinem Code geschützt.');
  }

  async function laden(f: File) {
    try {
      const b = pruefeBackup(JSON.parse(await f.text()));
      if (!confirm(`Backup vom ${datumText(b.exportedAt.slice(0, 10))} mit ${b.eintraege.length} Einträgen laden? Alle jetzigen Einträge werden ersetzt.`)) return;
      await importBackup(b);
      if (b.ziele || b.sondersaetze) window.setTimeout(() => setStand((n) => n + 1), 300);
      setMsg('Backup geladen.');
    } catch (e) {
      setMsg(e instanceof SyntaxError ? 'Das ist keine TRM-Sicherung.' : (e as Error).message);
    }
  }

  return (
    <div className="seite">
      <h1>Einstellungen</h1>
      <section className="karte" key={stand}>
        <h3>Provisionsziele</h3>
        <ZielFeld art="monat" name="Ziel pro Monat" wert={ziele.monat} platzhalter="z. B. 5.000" />
        <ZielFeld art="jahr" name="Ziel pro Jahr" wert={ziele.jahr} platzhalter={ziele.monat ? betragText(ziele.monat * 12) : 'z. B. 60.000'} />
        <p className="mini">{ziele.monat && !ziele.jahr ? `Ohne eigenes Jahresziel gilt 12 × Monatsziel: ${euro(ziele.monat * 12)}.` : 'Leer lassen, wenn du kein Ziel möchtest.'}</p>
      </section>
      <section className="karte">
        <h3>Provisionssätze</h3>
        <p className="mini">Muster-Sätze zum Anpassen. Änderungen werden sofort gespeichert und gelten für neue Einträge.</p>
        {sparten.map((s) => <SparteZeile key={s.id} sonder={sonder} s={s} eintraege={eintraege} />)}
        <form className="neu" onSubmit={async (e) => {
          e.preventDefault();
          if (!neuName.trim()) return;
          await db.sparten.add({ id: crypto.randomUUID(), name: neuName.trim(), basis: neuBasis, satz: 0, steuer: neuBasis === 'netto' ? STEUER_STANDARD : 0, sort: Math.max(0, ...sparten.map((s) => s.sort)) + 1 });
          setNeuName('');
        }}>
          <input aria-label="Neue Sparte" placeholder="Neue Sparte" value={neuName} onChange={(e) => setNeuName(e.target.value)} />
          <select aria-label="Berechnung" value={neuBasis} onChange={(e) => setNeuBasis(e.target.value as Basis)}>{(Object.keys(BASIS_INFO) as Basis[]).map((b) => <option key={b} value={b}>{BASIS_INFO[b].kurz}</option>)}</select>
          <button type="submit" className="rahmen">Hinzufügen</button>
        </form>
      </section>

      <Sondersaetze sparten={sparten} liste={sonder} benutzt={eintraege.map((e) => e.gesellschaft)} />

      <section className="karte">
        <h3>Backup</h3>
        <p className="mini">Deine Daten liegen nur auf diesem Gerät. Letztes Backup: {letztes ? datumText(letztes) : 'noch keins'}.</p>
        <button type="button" className="gold" onClick={() => void sichern()}>Backup erstellen</button>
        <button type="button" className="rahmen" onClick={() => datei.current?.click()}>Backup laden</button>
        <input ref={datei} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void laden(f); }} />
        {msg && <p className="hinweis" role="status">{msg}</p>}
      </section>

      <Export sparten={sparten} eintraege={eintraege} />

      <section className="karte">
        <h3>Zugangscode</h3>
        <p className="mini">Wird bei jedem Start verlangt und wenn die App länger als eine Minute im Hintergrund war.</p>
        <button type="button" className="rahmen" onClick={() => setPin('alt')}>Code ändern</button>
      </section>

      <button type="button" className="link rot" onClick={async () => {
        if (confirm('Wirklich alle Daten löschen?') && confirm('Ganz sicher? Das lässt sich nicht rückgängig machen.')) { await allesLoeschen(); location.reload(); }
      }}>Alle Daten löschen</button>
      <p className="mini mitte">TRM · Version {__APP_VERSION__}</p>

      {pin !== 'aus' && (
        <div className="lock ueber">
          {pin === 'alt' ? <PinAbfrage key="alt" titel="Bisherigen Code eingeben" onOk={() => setPin('neu')} /> : <NeuerPin key="neu" onDone={() => { setPin('aus'); }} />}
          <button type="button" className="link" onClick={() => setPin('aus')}>Abbrechen</button>
        </div>
      )}
    </div>
  );
}
