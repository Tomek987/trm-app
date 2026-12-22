import { useState } from 'react';
import { setSondersatz } from '../data/db';
import { parseSatz, zahl } from '../domain/format';
import type { Sondersatz } from '../domain/gesellschaften';
import { BASIS_INFO } from '../domain/provision';
import type { Sparte } from '../domain/types';
import { GesellschaftFeld } from './GesellschaftFeld';

function Zeile({ x, sparte }: { x: Sondersatz; sparte: Sparte }) {
  const [text, setText] = useState(zahl(x.satz).replace(/\./g, ''));
  return (
    <div className="satz">
      <div className="satz-reihe">
        <span><b>{x.gesellschaft}</b><small>{sparte.name} · statt {zahl(sparte.satz)} {BASIS_INFO[sparte.basis].kurz}</small></span>
        <input className="zahl" aria-label={`Satz ${x.gesellschaft} ${sparte.name}`} inputMode="decimal" value={text} onChange={(e) => {
          setText(e.target.value);
          const satz = parseSatz(e.target.value);
          if (satz !== undefined) void setSondersatz({ ...x, satz });
        }} />
      </div>
      {parseSatz(text) === undefined && <p className="fehler">Noch nicht gespeichert: Satz ist ungültig.</p>}
      <button type="button" className="link rot klein" onClick={() => { if (confirm(`Sondersatz für ${x.gesellschaft} (${sparte.name}) löschen?`)) void setSondersatz({ ...x, satz: undefined }); }}>Löschen</button>
    </div>
  );
}

export function Sondersaetze({ sparten, liste, benutzt }: { sparten: Sparte[]; liste: Sondersatz[]; benutzt: string[] }) {
  const [name, setName] = useState('');
  const [sparteId, setSparteId] = useState('');
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const sparte = sparten.find((s) => s.id === sparteId) ?? sparten[0];
  if (!sparte) return null;
  return (
    <section className="karte">
      <h3>Sondersätze je Gesellschaft</h3>
      <p className="mini">Zahlt eine Gesellschaft einen anderen Satz, trag ihn hier ein. Beim Eintragen wird er automatisch genommen.</p>
      {liste.map((x) => {
        const s = sparten.find((y) => y.id === x.sparteId);
        return s && <Zeile key={`${x.sparteId}|${x.gesellschaft}`} x={x} sparte={s} />;
      })}
      <form className="sonder" onSubmit={async (e) => {
        e.preventDefault();
        const satz = parseSatz(text);
        if (!name.trim() || satz === undefined) { setMsg('Bitte Gesellschaft und einen gültigen Satz eingeben.'); return; }
        await setSondersatz({ gesellschaft: name.trim(), sparteId: sparte.id, satz });
        setMsg(`Gespeichert: ${name.trim()}, ${sparte.name}, ${zahl(satz)} ${BASIS_INFO[sparte.basis].kurz}.`);
        setName('');
        setText('');
      }}>
        <GesellschaftFeld wert={name} benutzt={benutzt} onChange={setName} />
        <div className="zwei">
          <label className="feld"><span>Sparte</span><div><select value={sparte.id} onChange={(e) => setSparteId(e.target.value)}>{sparten.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div></label>
          <label className="feld"><span>Satz in {BASIS_INFO[sparte.basis].einheit}</span><div><input inputMode="decimal" autoComplete="off" placeholder={zahl(sparte.satz)} value={text} onChange={(e) => setText(e.target.value)} /></div></label>
        </div>
        <button type="submit" className="rahmen">Sondersatz speichern</button>
        {msg && <p className="hinweis" role="status">{msg}</p>}
      </form>
    </section>
  );
}
