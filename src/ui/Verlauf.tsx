import { useState } from 'react';
import { euro, zahl, zeitraumText } from '../domain/format';
import type { Summe } from '../domain/provision';
import { achsenMax } from '../domain/ziele';

type Mass = 'provision' | 'beitrag' | 'bewertungssumme' | 'anzahl';
const MASSE: [Mass, string][] = [['provision', 'Provision'], ['beitrag', 'Beitrag netto'], ['bewertungssumme', 'Bewertungssumme'], ['anzahl', 'Verträge']];

/** Zwölf Monatssäulen; Antippen, Maus oder Tastatur zeigt den Wert eines Monats. */
export function Verlauf({ monate, jahr, start, ziel }: { monate: Summe[]; jahr: string; start?: number; ziel?: number }) {
  const [mass, setMass] = useState<Mass>('provision');
  const letzter = monate.reduce((a, m, i) => (m.anzahl ? i : a), 0);
  const [gewaehlt, setGewaehlt] = useState(start ?? letzter);

  const werte = monate.map((m) => m[mass]);
  const linie = mass === 'provision' ? ziel : undefined;
  const text = (n: number) => (mass === 'anzahl' ? zahl(n) : euro(n));
  const max = achsenMax(Math.max(...werte, linie ?? 0), mass === 'anzahl' ? 2 : 10_000);
  const teiler = mass === 'anzahl' ? 1 : 100;
  const achse = (n: number) => (n === 0 ? '0' : max / teiler >= 1_000_000 ? `${zahl(n / teiler / 1_000_000)} Mio.` : max / teiler >= 10_000 ? `${zahl(n / teiler / 1000)} Tsd.` : zahl(n / teiler));
  const name = (i: number) => zeitraumText(`${jahr}-${String(i + 1).padStart(2, '0')}`);

  return (
    <section className="karte">
      <h3>Verlauf {jahr}</h3>
      <div className="masse" role="group" aria-label="Kennzahl">
        {MASSE.map(([k, l]) => <button key={k} type="button" className={mass === k ? 'on' : ''} aria-pressed={mass === k} onClick={() => setMass(k)}>{l}</button>)}
      </div>
      <p className="ablesen" aria-live="polite"><i />{name(gewaehlt)} <b>{text(werte[gewaehlt])}</b></p>
      <div className="plot">
        <div className="achse" aria-hidden="true">{[max, max / 2, 0].map((n) => <span key={n} style={{ bottom: `${(n / max) * 100}%` }}>{achse(n)}</span>)}</div>
        <div className="flaeche">
          {[1, 0.5, 0].map((n) => <hr key={n} style={{ bottom: `${n * 100}%` }} />)}
          <div className="saeulen">
            {werte.map((w, i) => (
              <button key={i} type="button" className={i === gewaehlt ? 'on' : ''} aria-label={`${name(i)}: ${text(w)}`} aria-pressed={i === gewaehlt}
                onClick={() => setGewaehlt(i)} onFocus={() => setGewaehlt(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && setGewaehlt(i)}>
                <i style={{ height: `${(w / max) * 100}%`, minHeight: w > 0 ? 2 : 0 }} />
              </button>
            ))}
          </div>
          {linie !== undefined && linie > 0 && <div className="ziellinie" style={{ bottom: `${(linie / max) * 100}%` }} />}
        </div>
        <div className="monate" aria-hidden="true">{[...'JFMAMJJASOND'].map((m, i) => <span key={i} className={i === gewaehlt ? 'on' : ''}>{m}</span>)}</div>
      </div>
      {linie !== undefined && linie > 0 && <p className="mini legende"><i />Monatsziel {euro(linie)}</p>}
      <details>
        <summary>Als Tabelle</summary>
        <table>
          <thead><tr><th>Monat</th><th>{MASSE.find(([k]) => k === mass)![1]}</th></tr></thead>
          <tbody>{werte.map((w, i) => <tr key={i}><td>{name(i)}</td><td>{text(w)}</td></tr>)}</tbody>
        </table>
      </details>
    </section>
  );
}
