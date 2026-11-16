import { useEffect, useMemo, useRef, useState } from 'react';
import { useCatalog } from '../lib/hooks';
import { search } from '../search/searchEngine';
import type { IndicatorRef } from '../store/projects';
import { IconSearch } from './Icons';

/** Campo di ricerca compatto per scegliere un indicatore dal catalogo reale. */
export function IndicatorPicker({ value, onChange }: { value?: IndicatorRef; onChange: (r: IndicatorRef) => void }) {
  const cat = useCatalog();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  const hits = useMemo(() => (cat.data && q.trim() ? search(cat.data.index, q, 12) : []), [cat.data, q]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const choose = (i: number) => {
    const h = hits[i];
    if (!h) return;
    onChange({ provider: h.meta.provider, code: h.meta.code, name: h.meta.name });
    setQ('');
    setOpen(false);
  };

  return (
    <div className="picker" ref={boxRef}>
      {value && (
        <div className="picker-current">
          <span className="code">{value.code}</span>
          <span>{value.name}</span>
        </div>
      )}
      <div className="search-input small">
        <IconSearch />
        <input
          value={q}
          placeholder={cat.loading ? 'Caricamento del catalogo…' : value ? 'Cambia indicatore…' : 'Cerca un indicatore (es. densità, PIL pro capite)…'}
          disabled={!cat.data}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, hits.length - 1));
            else if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
            else if (e.key === 'Enter') choose(active);
            else if (e.key === 'Escape') setOpen(false);
            else return;
            e.preventDefault();
          }}
        />
      </div>
      {cat.error && <div className="hint error-text">{cat.error}</div>}
      {open && q.trim() && cat.data && (
        <ul className="picker-list" role="listbox">
          {hits.length === 0 && <li className="muted">Nessun indicatore trovato nel catalogo.</li>}
          {hits.map((h, i) => (
            <li
              key={h.meta.code}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'active' : ''}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(i);
              }}
            >
              <span>{h.meta.name}</span>
              <span className="code">{h.meta.code}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
