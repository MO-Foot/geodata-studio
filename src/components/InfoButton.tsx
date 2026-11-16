import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { explanationFor } from '../explore/explanations';
import { indParam } from '../lib/indicatorRef';
import type { IndicatorDetails } from '../providers/types';

/** Pulsante «?» con la spiegazione dell'indicatore. Classe no-print: non compare in stampa né nelle esportazioni. */
export function InfoButton({ details }: { details?: IndicatorDetails }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  if (!details) return null;
  const ex = explanationFor(details.provider, details.code);
  const official = (details.longDefinition || details.description || '').trim();
  return (
    <span className="info-btn no-print" ref={ref}>
      <button type="button" className="info-q" aria-expanded={open} aria-label="Che cosa misura questo indicatore?" onClick={() => setOpen((o) => !o)}>?</button>
      {open && (
        <div className="info-pop" role="dialog">
          {ex ? (
            <>
              <div className="info-h">Che cosa misura</div>
              <p>{ex.what}</p>
              {ex.read && (<><div className="info-h">Come leggerlo</div><p>{ex.read}</p></>)}
            </>
          ) : null}
          {official && (
            <>
              <div className="info-h">Definizione della fonte</div>
              <p className="info-official">{official.length > 700 ? official.slice(0, 700) + '…' : official}</p>
            </>
          )}
          {details.limitations && !ex && (<><div className="info-h">Avvertenze</div><p>{details.limitations.length > 400 ? details.limitations.slice(0, 400) + '…' : details.limitations}</p></>)}
          <Link className="info-link" to={`/esplora?ind=${encodeURIComponent(indParam(details.provider, details.code))}`}>Scheda completa dell'indicatore</Link>
        </div>
      )}
    </span>
  );
}
