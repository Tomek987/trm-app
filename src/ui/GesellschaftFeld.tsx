import { useState } from 'react';
import { normal, vorschlaege } from '../domain/gesellschaften';

/** Textfeld mit Vorschlägen; eigene Namen sind weiterhin möglich. */
export function GesellschaftFeld({ wert, benutzt, onChange }: { wert: string; benutzt: string[]; onChange: (s: string) => void }) {
  const [offen, setOffen] = useState(false);
  const treffer = offen ? vorschlaege(wert, benutzt).filter((n) => n !== wert) : [];
  const waehlen = (n: string) => { onChange(n); setOffen(false); };
  return (
    <div className="gesellschaft" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOffen(false); }}>
      <label className="feld"><span>Gesellschaft</span><div>
        <input autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="Name eintippen" value={wert} aria-expanded={treffer.length > 0}
          onFocus={() => setOffen(true)} onChange={(e) => { onChange(e.target.value); setOffen(true); }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOffen(false);
            if (e.key === 'Enter' && treffer[0]) { e.preventDefault(); waehlen(treffer.find((n) => normal(n) === normal(wert)) ?? treffer[0]); }
          }} />
      </div></label>
      {treffer.length > 0 && (
        <div className="vorschlaege" role="group" aria-label="Vorschläge">
          {/* mousedown verhindern, damit das Feld beim Antippen nicht vorher den Fokus verliert */}
          {treffer.map((n) => <button key={n} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => waehlen(n)}>{n}</button>)}
        </div>
      )}
    </div>
  );
}
