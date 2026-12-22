import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db, getMeta, getSondersaetze, type Entwurf } from '../data/db';
import { datumText, euro, heute, kundeText, parseKunde, verschiebe, zeitraumText } from '../domain/format';
import { bestand, nachSparte, neugeschaeft, SACH_ARTEN, summiere, type Summe } from '../domain/provision';
import type { Eintrag, Sparte } from '../domain/types';
import { monatsSummen, zielFuer, type Ziele } from '../domain/ziele';
import { EintragForm } from './EintragForm';
import { Settings } from './Settings';
import { Verlauf } from './Verlauf';

type Tab = 'uebersicht' | 'eintraege' | 'bestand' | 'mehr';
const TABS: [Tab, string, string][] = [
  ['uebersicht', 'Übersicht', 'M4 20V11M10 20V4M16 20v-7M22 20H2'],
  ['eintraege', 'Einträge', 'M4 6h16M4 12h16M4 18h10'],
  ['bestand', 'Bestand', 'M3 8h18v12H3zM8 8V4h8v4'],
  ['mehr', 'Mehr', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6'],
];

const beitragZeile = (s: Summe) => [s.beitrag > 0 && `${euro(s.beitrag)} netto`, s.bewertungssumme > 0 && `${euro(s.bewertungssumme)} BWS`].filter(Boolean).join(' · ');
const vertraege = (n: number) => `${n} ${n === 1 ? 'Vertrag' : 'Verträge'}`;

function Installieren() {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (!/iPhone|iPad|iPod/.test(navigator.userAgent) || nav.standalone) return null;
  return <p className="hinweis">Du bist im Browser. Tippe auf Teilen → „Zum Home-Bildschirm“ und trage deine Daten erst dort ein. Beide haben getrennte Speicher.</p>;
}

function SpartenListe({ zeilen, mitProvision }: { zeilen: { sparte: Sparte; summe: Summe }[]; mitProvision: 'gross' | 'klein' }) {
  const max = Math.max(1, ...zeilen.map((z) => z.summe.provision));
  return (
    <>
      {zeilen.map(({ sparte, summe }) => (
        <div key={sparte.id} className={`sparte${summe.anzahl ? '' : ' leer'}`}>
          <div><b>{sparte.name}</b><b className="wert">{mitProvision === 'gross' ? euro(summe.provision) : vertraege(summe.anzahl)}</b></div>
          <div className="mini"><span>{beitragZeile(summe) || 'Noch nichts'}</span><span>{summe.anzahl > 0 && (mitProvision === 'gross' ? vertraege(summe.anzahl) : `Provision ${euro(summe.provision)}`)}</span></div>
          {mitProvision === 'gross' && <div className="balken"><i style={{ width: `${(summe.provision / max) * 100}%` }} /></div>}
        </div>
      ))}
    </>
  );
}

function Ziel({ provision, ziel, jahr, onFestlegen }: { provision: number; ziel?: number; jahr: boolean; onFestlegen: () => void }) {
  if (!ziel) return <button type="button" className="ziel-neu" onClick={onFestlegen}>Ziel festlegen</button>;
  const prozent = Math.floor((provision / ziel) * 100);
  return (
    <div className="ziel">
      <div><span>{jahr ? 'Jahresziel' : 'Monatsziel'} {euro(ziel)}</span><b>{prozent} %</b></div>
      <div className="ziel-balken" role="progressbar" aria-label="Zielerreichung" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, prozent)}><i style={{ width: `${Math.min(100, (provision / ziel) * 100)}%` }} /></div>
      <small>{provision >= ziel ? `✓ Ziel erreicht${provision > ziel ? `, ${euro(provision - ziel)} darüber` : ''}` : `Noch ${euro(ziel - provision)}`}</small>
    </div>
  );
}

function Vergleich({ jetzt, vorher, zu }: { jetzt: number; vorher: number; zu: string }) {
  if (!vorher) return null;
  const d = jetzt - vorher;
  return <p className="vergleich">{d === 0 ? `Genauso viel wie ${zu}` : `${d > 0 ? '▲' : '▼'} ${euro(Math.abs(d))} ${d > 0 ? 'mehr' : 'weniger'} als ${zu}`}</p>;
}

function Uebersicht({ eintraege, sparten, zeitraum, setZeitraum, ziele, onZiel }: { ziele: Ziele; onZiel: () => void; eintraege: Eintrag[]; sparten: Sparte[]; zeitraum: string; setZeitraum: (z: string) => void }) {
  const liste = neugeschaeft(eintraege, zeitraum);
  const s = summiere(liste);
  const jahr = zeitraum.length === 4;
  const davor = verschiebe(zeitraum, -1);
  const j = zeitraum.slice(0, 4);
  return (
    <>
      <header className="held">
        <div className="held-innen">
          <div className="marke-zeile"><b>TRM</b><span>Thomas Reindl Versicherungsmakler</span></div>
          <div className="umschalter">
            <button type="button" className={jahr ? '' : 'on'} aria-pressed={!jahr} onClick={() => jahr && setZeitraum(zeitraum === heute().slice(0, 4) ? heute().slice(0, 7) : `${zeitraum}-01`)}>Monat</button>
            <button type="button" className={jahr ? 'on' : ''} aria-pressed={jahr} onClick={() => setZeitraum(zeitraum.slice(0, 4))}>Jahr</button>
          </div>
          <div className="blaettern">
            <button type="button" aria-label="Zurück" onClick={() => setZeitraum(verschiebe(zeitraum, -1))}>‹</button>
            <span>{zeitraumText(zeitraum)}</span>
            <button type="button" aria-label="Weiter" onClick={() => setZeitraum(verschiebe(zeitraum, 1))}>›</button>
          </div>
          <p>Provision</p>
          <strong className="summe">{euro(s.provision)}</strong>
          <Vergleich jetzt={s.provision} vorher={summiere(neugeschaeft(eintraege, davor)).provision} zu={jahr ? davor : `im ${zeitraumText(davor)}`} />
          <Ziel provision={s.provision} ziel={zielFuer(ziele, zeitraum)} jahr={jahr} onFestlegen={onZiel} />
          <div className="held-zwei"><span>Ausgezahlt<b>{euro(s.ausgezahlt)}</b></span><span>Noch offen<b>{euro(s.provision - s.ausgezahlt)}</b></span></div>
        </div>
      </header>
      <div className="seite">
        <Installieren />
        <Verlauf key={zeitraum} monate={monatsSummen(eintraege, j)} jahr={j} start={jahr ? undefined : Number(zeitraum.slice(5)) - 1} ziel={ziele.monat} />
        <section className="karte">
          <h3>Umsatz</h3>
          <div className="zeile"><span>Jahresbeiträge brutto</span><b>{euro(s.brutto)}</b></div>
          <div className="zeile"><span>Jahresbeiträge netto</span><b>{euro(s.beitrag)}</b></div>
          <div className="zeile"><span>Bewertungssumme</span><b>{euro(s.bewertungssumme)}</b></div>
          <div className="zeile"><span>Neue Verträge</span><b>{s.anzahl}</b></div>
        </section>
        <section className="karte"><h3>Provision nach Sparte</h3><SpartenListe zeilen={nachSparte(liste, sparten)} mitProvision="gross" /></section>
      </div>
    </>
  );
}

function Liste({ eintraege, sparten, onOpen }: { eintraege: Eintrag[]; sparten: Sparte[]; onOpen: (e: Eintrag) => void }) {
  const [sparte, setSparte] = useState('');
  const [kunde, setKunde] = useState('');
  const liste = eintraege.filter((e) => (!sparte || e.sparteId === sparte) && (!kunde || e.kunde === parseKunde(kunde))).sort((a, b) => b.datum.localeCompare(a.datum) || b.id! - a.id!);
  const monate = [...new Set(liste.map((e) => e.datum.slice(0, 7)))];
  return (
    <div className="seite">
      <h1>Einträge</h1>
      <div className="chips"><button type="button" className={sparte ? '' : 'on'} onClick={() => setSparte('')}>Alle</button>{sparten.map((s) => <button key={s.id} type="button" className={sparte === s.id ? 'on' : ''} onClick={() => setSparte(s.id)}>{s.name}</button>)}</div>
      <label className="feld"><span>Nach Kundennummer suchen</span><div><input inputMode="numeric" autoComplete="off" placeholder="z. B. 0001" value={kunde} onChange={(e) => setKunde(e.target.value.replace(/\D/g, '').slice(0, 6))} /></div></label>
      {liste.length === 0 && <p className="nichts">{eintraege.length ? 'Keine passenden Einträge.' : 'Noch keine Einträge. Tippe unten auf das Plus.'}</p>}
      {monate.map((m) => (
        <section key={m} className="karte liste">
          <h3>{zeitraumText(m)}</h3>
          {liste.filter((e) => e.datum.startsWith(m)).map((e) => (
            <button key={e.id} type="button" className={`eintrag${e.status === 'storniert' ? ' storno' : ''}`} onClick={() => onOpen(e)}>
              <span><b>{kundeText(e.kunde)} · {sparten.find((s) => s.id === e.sparteId)?.name}</b><small>{[datumText(e.datum), e.art && e.art !== 'sonstiges' && SACH_ARTEN[e.art].name, e.gesellschaft].filter(Boolean).join(' · ')}</small></span>
              <span className="rechts"><b>{e.altbestand ? 'Altvertrag' : euro(e.provision)}</b><small>{euro(e.brutto)} · {e.status}</small></span>
            </button>
          ))}
        </section>
      ))}
    </div>
  );
}

function Bestand({ eintraege, sparten }: { eintraege: Eintrag[]; sparten: Sparte[] }) {
  const liste = bestand(eintraege);
  const s = summiere(liste);
  return (
    <div className="seite">
      <h1>Bestand</h1>
      <section className="karte dunkel">
        <p>Gesamt</p><strong className="summe">{vertraege(s.anzahl)}</strong>
        <div className="zeile"><span>Jahresbeiträge brutto</span><b>{euro(s.brutto)}</b></div>
        <div className="zeile"><span>Jahresbeiträge netto</span><b>{euro(s.beitrag)}</b></div>
        <div className="zeile"><span>Bewertungssumme</span><b>{euro(s.bewertungssumme)}</b></div>
        <div className="zeile"><span>Provision daraus</span><b>{euro(s.provision)}</b></div>
      </section>
      <section className="karte"><h3>Nach Sparte</h3><SpartenListe zeilen={nachSparte(liste, sparten)} mitProvision="klein" /></section>
      <p className="mini">Zum Bestand zählen policierte und ausgezahlte Verträge sowie Altverträge.</p>
    </div>
  );
}

export function App() {
  const sparten = useLiveQuery(() => db.sparten.orderBy('sort').toArray(), []);
  const eintraege = useLiveQuery(() => db.eintraege.toArray(), []);
  const entwurf = useLiveQuery(() => getMeta<Entwurf>('entwurf').then((e) => e ?? null), []);
  const ziele = useLiveQuery(() => getMeta<Ziele>('ziele').then((z) => z ?? {}), []);
  const sonder = useLiveQuery(getSondersaetze, []);
  const [tab, setTab] = useState<Tab>('uebersicht');
  const [zeitraum, setZeitraum] = useState(heute().slice(0, 7));
  const [form, setForm] = useState<'neu' | Eintrag>();
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);

  if (!sparten || !eintraege || !ziele || !sonder || entwurf === undefined) return null;
  return (
    <>
      <main>
        {tab === 'uebersicht' && <Uebersicht {...{ eintraege, sparten, zeitraum, setZeitraum, ziele }} onZiel={() => setTab('mehr')} />}
        {tab === 'eintraege' && <Liste eintraege={eintraege} sparten={sparten} onOpen={setForm} />}
        {tab === 'bestand' && <Bestand eintraege={eintraege} sparten={sparten} />}
        {tab === 'mehr' && <Settings sparten={sparten} eintraege={eintraege} ziele={ziele} sonder={sonder} />}
      </main>
      {tab !== 'mehr' && sparten.length > 0 && (
        <button type="button" className={`plus${entwurf ? ' weiter' : ''}`} aria-label={entwurf ? 'Entwurf fortsetzen' : 'Neuer Eintrag'} onClick={() => setForm('neu')}>{entwurf ? 'Entwurf fortsetzen' : '+'}</button>
      )}
      <nav>
        {TABS.map(([k, l, d]) => (
          <button key={k} type="button" className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>{l}
          </button>
        ))}
      </nav>
      {form && <EintragForm eintrag={form === 'neu' ? undefined : form} entwurf={entwurf ?? undefined} sparten={sparten} eintraege={eintraege} sonder={sonder} onClose={() => setForm(undefined)} />}
    </>
  );
}
