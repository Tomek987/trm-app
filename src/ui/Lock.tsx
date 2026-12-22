import { useEffect, useRef, useState, type ReactNode } from 'react';
import { allesLoeschen } from '../data/db';
import { hatPin, pruefePin, setzePin, wartezeit } from '../data/pin';

/** So lange darf die App im Hintergrund sein, ohne dass der Code neu verlangt wird. */
const FRIST_MS = 60_000;

export function PinPad({ titel, hinweis, onPin, gesperrt }: { titel: string; hinweis?: string; onPin: (pin: string) => Promise<void>; gesperrt?: boolean }) {
  const [pin, setPin] = useState('');
  const pinRef = useRef('');
  const busy = useRef(false);

  async function taste(t: string) {
    if (busy.current || gesperrt) return;
    pinRef.current = t === '⌫' ? pinRef.current.slice(0, -1) : (pinRef.current + t).slice(0, 4);
    setPin(pinRef.current);
    if (pinRef.current.length < 4) return;
    busy.current = true;
    try {
      await onPin(pinRef.current);
    } finally {
      pinRef.current = '';
      setPin('');
      busy.current = false;
    }
  }
  const tasteRef = useRef(taste);
  tasteRef.current = taste;

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) void tasteRef.current(e.key);
      if (e.key === 'Backspace') void tasteRef.current('⌫');
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  return (
    <div className="pin">
      <h2>{titel}</h2>
      <div className="dots" aria-label={`${pin.length} von 4 Ziffern`}>{[0, 1, 2, 3].map((i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}</div>
      <p className="pin-hint" role="status">{hinweis}</p>
      <div className="keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((t, i) =>
          t ? <button key={i} type="button" disabled={gesperrt} aria-label={t === '⌫' ? 'Löschen' : t} onClick={() => void taste(t)}>{t}</button> : <span key={i} />)}
      </div>
    </div>
  );
}

/** Neuen Code zweimal eingeben. */
export function NeuerPin({ onDone }: { onDone: () => void }) {
  const [erster, setErster] = useState<string>();
  const [hinweis, setHinweis] = useState('Merk ihn dir gut, er lässt sich nicht wiederherstellen.');
  return (
    <PinPad
      titel={erster ? 'Code wiederholen' : 'Neuen 4-stelligen Code wählen'}
      hinweis={hinweis}
      onPin={async (p) => {
        if (!erster) { setErster(p); setHinweis(''); return; }
        if (p !== erster) { setErster(undefined); setHinweis('Die Codes waren verschieden. Bitte noch einmal.'); return; }
        await setzePin(p);
        onDone();
      }}
    />
  );
}

/** Fragt den bestehenden Code ab, inklusive Wartezeit nach Fehlversuchen. */
export function PinAbfrage({ titel, onOk }: { titel: string; onOk: () => void }) {
  const [hinweis, setHinweis] = useState('');
  const [rest, setRest] = useState(0);
  useEffect(() => {
    const tick = () => void wartezeit().then(setRest);
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <PinPad
      titel={titel}
      gesperrt={rest > 0}
      hinweis={rest > 0 ? `Zu viele Versuche. Warte noch ${rest} Sekunden.` : hinweis}
      onPin={async (p) => {
        if (await pruefePin(p)) return onOk();
        setHinweis('Falscher Code');
        setRest(await wartezeit());
      }}
    />
  );
}

export function Gate({ children }: { children: ReactNode }) {
  const [zustand, setZustand] = useState<'laden' | 'neu' | 'zu' | 'offen' | 'fehler'>('laden');

  useEffect(() => {
    hatPin().then((p) => setZustand(p ? 'zu' : 'neu')).catch(() => setZustand('fehler'));
    let weg = 0;
    const h = () => {
      if (document.visibilityState === 'hidden') weg = Date.now();
      else if (weg && Date.now() - weg > FRIST_MS) setZustand((z) => (z === 'offen' ? 'zu' : z));
    };
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
  }, []);

  if (zustand === 'offen') return <>{children}</>;
  return (
    <div className="lock">
      <div className="marke">TRM</div>
      {zustand === 'fehler' && <p>Der Speicher ist nicht verfügbar. Öffne die App nicht im privaten Modus.</p>}
      {zustand === 'neu' && <NeuerPin onDone={() => setZustand('offen')} />}
      {zustand === 'zu' && (
        <>
          <PinAbfrage titel="Code eingeben" onOk={() => setZustand('offen')} />
          <button type="button" className="link" onClick={async () => {
            if (!confirm('Ohne Code kommst du nur wieder hinein, wenn alle Daten auf diesem Gerät gelöscht werden. Danach kannst du ein Backup laden. Alles löschen?')) return;
            if (!confirm('Ganz sicher? Das lässt sich nicht rückgängig machen.')) return;
            await allesLoeschen();
            setZustand('neu');
          }}>Code vergessen?</button>
        </>
      )}
    </div>
  );
}
