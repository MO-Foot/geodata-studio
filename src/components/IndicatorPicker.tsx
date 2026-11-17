import { useEffect, useMemo, useRef, useState } from 'react';
import { useCatalog } from '../lib/hooks';
import { search } from '../search/searchEngine';
import { THEME_TILES, metaKey, tileContent } from '../explore/themes';
import type { IndicatorMeta } from '../providers/types';
import type { IndicatorRef } from '../store/projects';
import { IconSearch } from './Icons';

/** Campo di ricerca compatto per scegliere un indicatore dal catalogo reale. */
export function IndicatorPicker({ value, onChange }: { value?: IndicatorRef; onChange: (r: IndicatorRef) => void }) {
  const cat = useCatalog();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  const [theme, setTheme] = useState<string | null>(null);
  const hits = useMemo(() => (cat.data && q.trim() ? search(cat.data.index, q, 12).map((h) => h.meta) : []), [cat.data, q]);

  /** Suggerimenti quando il campo è vuoto: indicatori della stessa fonte regionale o dello stesso tema. */
  const suggestions = useMemo((): { title: string; items: IndicatorMeta[] } | null => {
    if (!cat.data) return null;
    const { catalog, index } = cat.data;
    if (theme) {
      const t = THEME_TILES.find((x) => x.id === theme)!;
      const c = tileContent(t, catalog, index);
      return { title: t.label, items: [...c.featured, ...c.others].slice(0, 25) };
    }
    if (value && (value.provider === 'bfs' || value.provider === 'eurostat' || value.provider === 'ustat')) {
      return {
        title: value.provider === 'bfs' ? 'Altri indicatori per Cantoni e Comuni (UST)' : value.provider === 'ustat' ? 'Altre tabelle del Cantone Ticino (USTAT)' : 'Altri indicatori per le regioni europee (Eurostat)',
        items: catalog.filter((m) => m.provider === value.provider && m.code !== value.code.split('~')[0]),
      };
    }
    // stesso tema dell'indicatore attuale, altrimenti i temi principali
    const key = value ? `${value.provider}:${value.code}` : '';
    const own = THEME_TILES.find((t) => tileContent(t, catalog, index).featured.some((m) => metaKey(m) === key));
    if (own) return { title: `Altri indicatori di base: ${own.label}`, items: tileContent(own, catalog, index).featured.filter((m) => metaKey(m) !== key) };
    // nessun indicatore scelto: i primi indicatori di base di ogni tema
    return { title: 'Indicatori più usati (uno o due per tema)', items: THEME_TILES.flatMap((t) => tileContent(t, catalog, index).featured.slice(0, 2)).filter((m, i, arr) => arr.findIndex((x) => metaKey(x) === metaKey(m)) === i) };
  }, [cat.data, theme, value]);
  const items = q.trim() ? hits : suggestions?.items ?? [];

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const choose = (i: number) => {
    const m = items[i];
    if (!m) return;
    onChange({ provider: m.provider, code: m.code, name: m.name });
    setQ('');
    setTheme(null);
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
            if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, items.length - 1));
            else if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
            else if (e.key === 'Enter') choose(active);
            else if (e.key === 'Escape') setOpen(false);
            else return;
            e.preventDefault();
          }}
        />
      </div>
      {cat.error && <div className="hint error-text">{cat.error}</div>}
      {open && cat.data && (
        <div className="picker-list">
          {!q.trim() && (
            <div className="picker-themes">
              <select className="input" value={theme ?? ''} onMouseDown={(e) => e.stopPropagation()}
                onChange={(e) => { setTheme(e.target.value || null); setActive(0); }}>
                <option value="">Sfoglia per tema…</option>
                {THEME_TILES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
          )}
          {!q.trim() && suggestions && <div className="picker-group">{suggestions.title}</div>}
          <ul role="listbox">
            {q.trim() && hits.length === 0 && <li className="muted">Nessun indicatore trovato nel catalogo.</li>}
            {items.map((m, i) => (
              <li
                key={m.provider + m.code}
                role="option"
                aria-selected={i === active}
                className={i === active ? 'active' : ''}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(i);
                }}
              >
                <span>{m.name}</span>
                <span className="code">{m.code}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
