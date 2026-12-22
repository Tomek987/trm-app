import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { db, eintragAnlegen, naechsteKundennummer, setMeta, type Entwurf } from '../data/db';
import { betragText, euro, heute, kundeText, parseBetrag, parseKunde, zahl } from '../domain/format';
import { satzFuer, sondersatzFuer, type Sondersatz } from '../domain/gesellschaften';
import { BASIS_INFO, hatArten, nettoAus, provisionFuer, SACH_ARTEN, steuerFuer } from '../domain/provision';
import { ARTEN, STATUS, type Eintrag, type Sparte } from '../domain/types';
import { GesellschaftFeld } from './GesellschaftFeld';

const leer = (sparteId: string): Entwurf => ({ datum: heute(), sparteId, betrag: '', status: 'policiert', altbestand: false, gesellschaft: '', kunde: null, notiz: '' });

function ausEintrag(e: Eintrag): Entwurf {
  const { datum, sparteId, art, status, altbestand, gesellschaft, notiz } = e;
  return { datum, sparteId, art, status, altbestand, gesellschaft, notiz, kunde: kundeText(e.kunde), betrag: betragText(e.brutto), manuell: e.manuell ? betragText(e.provision) : undefined };
}

/** Neuer Eintrag: jede Eingabe landet sofort im Entwurf. Vorhandener Eintrag: gültige Änderungen werden sofort gespeichert. */
export function EintragForm({ eintrag, entwurf, sparten, eintraege, sonder, onClose }: { eintrag?: Eintrag; entwurf?: Entwurf; sparten: Sparte[]; eintraege: Eintrag[]; sonder: Sondersatz[]; onClose: () => void }) {
  const [f, setF] = useState<Entwurf>(() => {
    if (eintrag) return ausEintrag(eintrag);
    return entwurf && sparten.some((s) => s.id === entwurf.sparteId) ? entwurf : leer(sparten[0].id);
  });
  const naechste = useLiveQuery(naechsteKundennummer, []);
  const [fehler, setFehler] = useState('');
  const fertig = useRef(false);

  useEffect(() => {
    const alt = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = alt; };
  }, []);

  /**
   * Der damalige Satz bleibt, solange die Sparte gleich bleibt und kein Wechsel der Gesellschaft einen Sondersatz betrifft.
   * Die damalige Steuer bleibt nur bei gleicher Art.
   */
  function konditionen(x: Entwurf) {
    const s = sparten.find((y) => y.id === x.sparteId)!;
    const alt = eintrag?.sparteId === x.sparteId ? eintrag : undefined;
    const gleicheArt = alt && (alt.art ?? 'sonstiges') === (x.art ?? 'sonstiges');
    const betrifftSonder = alt && alt.gesellschaft !== x.gesellschaft
      && (sondersatzFuer(sonder, s.id, x.gesellschaft) !== undefined || sondersatzFuer(sonder, s.id, alt.gesellschaft) !== undefined);
    return { satz: alt && !betrifftSonder ? alt.satz : satzFuer(s, x.gesellschaft, sonder), basis: (alt ?? s).basis, steuer: gleicheArt ? alt.steuer : steuerFuer(s, x.art) };
  }
  const { satz, basis, steuer } = konditionen(f);
  const info = BASIS_INFO[basis];
  const istSonder = sondersatzFuer(sonder, f.sparteId, f.gesellschaft) === satz;
  const brutto = parseBetrag(f.betrag);
  const cent = brutto === undefined ? undefined : nettoAus(brutto, steuer);
  const automatisch = cent === undefined ? undefined : provisionFuer({ betrag: cent, satz, basis, altbestand: f.altbestand });
  const frei = f.manuell !== undefined && !f.altbestand;
  const provision = frei ? parseBetrag(f.manuell!) : automatisch;

  const vertraegeVon = (x: Entwurf) => {
    const nr = parseKunde(x.kunde ?? '');
    return nr === undefined ? 0 : eintraege.filter((e) => e.kunde === nr).length;
  };
  const anzahl = vertraegeVon(f);

  function bauen(x: Entwurf): (Omit<Eintrag, 'kunde'> & { kunde?: number }) | undefined {
    const eingabe = parseBetrag(x.betrag);
    if (!eingabe || !/^\d{4}-\d{2}-\d{2}$/.test(x.datum)) return undefined;
    if (x.kunde !== null && !vertraegeVon(x)) return undefined;
    const manuell = x.manuell !== undefined && !x.altbestand;
    const eigene = manuell ? parseBetrag(x.manuell!) : 0;
    if (eigene === undefined) return undefined;
    const k = konditionen(x);
    const e = { ...x, ...k, art: hatArten(x.sparteId) ? (x.art ?? 'sonstiges') : undefined, kunde: x.kunde === null ? undefined : parseKunde(x.kunde), brutto: eingabe, betrag: nettoAus(eingabe, k.steuer), manuell: manuell || undefined, provision: 0 };
    return { ...e, provision: manuell ? eigene : provisionFuer(e) };
  }

  function aendern(patch: Partial<Entwurf>) {
    const neu = { ...f, ...patch };
    setF(neu);
    setFehler('');
    const melden = () => setFehler('Speichern hat nicht geklappt. Bitte prüfe den Gerätespeicher.');
    if (!eintrag) { setMeta('entwurf', neu).catch(melden); return; }
    const e = bauen(neu);
    if (e) db.eintraege.update(eintrag.id!, { ...e }).catch(melden);
  }

  async function eintragen() {
    const e = bauen(f);
    if (f.kunde !== null && !anzahl) { setFehler('Diese Kundennummer gibt es noch nicht.'); return; }
    if (frei && provision === undefined) { setFehler('Bitte eine gültige Provision eingeben oder automatisch berechnen lassen.'); return; }
    if (!e) { setFehler('Bitte Datum und einen gültigen Betrag eingeben, z. B. 1.250,50.'); return; }
    if (fertig.current) return;
    fertig.current = true;
    try {
      await eintragAnlegen(e);
      onClose();
    } catch {
      fertig.current = false;
      setFehler('Speichern hat nicht geklappt. Bitte prüfe den Gerätespeicher.');
    }
  }

  const unvollstaendig = eintrag && !bauen(f);

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={eintrag ? 'Eintrag bearbeiten' : 'Neuer Eintrag'} onClick={(e) => e.stopPropagation()}>
        <div className="kopf">
          <h2>{eintrag ? 'Eintrag bearbeiten' : 'Neuer Eintrag'}</h2>
          <button type="button" className="rund" aria-label="Schließen" onClick={onClose}>✕</button>
        </div>

        {!eintrag && (
          <div className="wahl">
            <button type="button" className={f.kunde === null ? 'on' : ''} aria-pressed={f.kunde === null} onClick={() => aendern({ kunde: null })}>Neuer Kunde<b>{naechste ? kundeText(naechste) : ''}</b></button>
            <button type="button" className={f.kunde !== null ? 'on' : ''} aria-pressed={f.kunde !== null} disabled={eintraege.length === 0} onClick={() => f.kunde === null && aendern({ kunde: '' })}>Bestehender<b>Kunde</b></button>
          </div>
        )}
        {f.kunde !== null && (
          <label className="feld"><span>Kundennummer{anzahl > 0 && ` · ${anzahl} ${anzahl === 1 ? 'Vertrag' : 'Verträge'}`}{anzahl === 0 && f.kunde && ' · nicht gefunden'}</span>
            <div><input inputMode="numeric" autoComplete="off" placeholder="z. B. 0001" value={f.kunde} onChange={(e) => aendern({ kunde: e.target.value.replace(/\D/g, '').slice(0, 6) })} /></div>
          </label>
        )}

        <div className="chips">
          {sparten.map((s) => <button key={s.id} type="button" className={s.id === f.sparteId ? 'on' : ''} aria-pressed={s.id === f.sparteId} onClick={() => aendern({ sparteId: s.id, art: undefined })}>{s.name}</button>)}
        </div>

        {hatArten(f.sparteId) && (
          <div className="arten" role="group" aria-label="Art des Sachvertrags">
            {ARTEN.map((a) => <button key={a} type="button" className={a === (f.art ?? 'sonstiges') ? 'on' : ''} aria-pressed={a === (f.art ?? 'sonstiges')} onClick={() => aendern({ art: a })}>{SACH_ARTEN[a].name}</button>)}
          </div>
        )}

        <GesellschaftFeld wert={f.gesellschaft} benutzt={eintraege.map((e) => e.gesellschaft)} onChange={(gesellschaft) => aendern({ gesellschaft })} />

        <label className="feld gross"><span>{info.betrag}</span>
          <div><input inputMode="decimal" autoComplete="off" placeholder="0,00" value={f.betrag} onChange={(e) => aendern({ betrag: e.target.value })} /><b>€</b></div>
        </label>
        {basis === 'netto' && <p className="netto">Netto <b>{cent === undefined ? '–' : euro(cent)}</b> <small>ohne {zahl(steuer)} % Versicherungsteuer</small></p>}
        <div className="ergebnis">
          <span>Provision<small>{f.altbestand ? 'Altvertrag, keine neue Provision' : frei ? 'Frei eingetragen' : `${zahl(satz)} ${info.kurz}${istSonder ? ' · Sondersatz' : ''}`}</small></span>
          <strong>{provision === undefined ? '–' : euro(provision)}</strong>
        </div>
        {frei && (
          <label className="feld"><span>Provision frei eintragen{automatisch !== undefined && ` · automatisch wären ${euro(automatisch)}`}</span>
            <div><input inputMode="decimal" autoComplete="off" placeholder="0,00" value={f.manuell} onChange={(e) => aendern({ manuell: e.target.value })} /><b className="euro">€</b></div>
          </label>
        )}
        {!f.altbestand && (
          <button type="button" className="link umschalt" onClick={() => aendern({ manuell: frei ? undefined : automatisch === undefined ? '' : betragText(automatisch) })}>
            {frei ? 'Wieder automatisch berechnen' : 'Provision selbst eintragen'}
          </button>
        )}

        <div className="zwei">
          <label className="feld"><span>Datum</span><div><input type="date" value={f.datum} onChange={(e) => aendern({ datum: e.target.value })} /></div></label>
          <label className="feld"><span>Status</span><div>
            <select value={f.status} onChange={(e) => aendern({ status: e.target.value as Entwurf['status'] })}>{STATUS.map((s) => <option key={s}>{s}</option>)}</select>
          </div></label>
        </div>
        <label className="haken"><input type="checkbox" checked={f.altbestand} onChange={(e) => aendern({ altbestand: e.target.checked })} /><span>Altvertrag<small>Zählt nur zum Bestand, nicht zu Umsatz und Provision</small></span></label>
        <label className="feld"><span>Notiz</span><div><input value={f.notiz} onChange={(e) => aendern({ notiz: e.target.value })} /></div></label>

        {fehler && <p className="fehler" role="alert">{fehler}</p>}
        {unvollstaendig && <p className="fehler" role="alert">Noch nicht gespeichert: Betrag, Provision, Datum oder Kundennummer ist ungültig.</p>}
        {eintrag ? (
          <>
            <button type="button" className="gold" onClick={onClose}>Fertig</button>
            <p className="mini mitte">Änderungen werden automatisch gespeichert.</p>
            <button type="button" className="link rot" onClick={async () => {
              if (!confirm('Diesen Eintrag löschen?')) return;
              await db.eintraege.delete(eintrag.id!);
              onClose();
            }}>Eintrag löschen</button>
          </>
        ) : (
          <>
            <button type="button" className="gold" onClick={() => void eintragen()}>Eintragen</button>
            <p className="mini mitte">Deine Eingaben bleiben auch beim Schließen erhalten.</p>
            <button type="button" className="link" onClick={async () => { await db.meta.delete('entwurf'); onClose(); }}>Entwurf verwerfen</button>
          </>
        )}
      </div>
    </div>
  );
}
