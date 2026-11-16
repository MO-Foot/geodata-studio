import { useEffect, useState, type ReactNode } from 'react';
import { IndicatorPicker } from '../components/IndicatorPicker';
import { PageHeader } from '../components/Layout';
import { DEFAULT_LAYOUT, WIDGETS, infoOf, newId, type Widget } from '../dashboard/types';
import {
  CollectionsWidget, CompareWidget, EuropeWidget, FeaturedWidget, GroupWidget, RecentWidget, SearchWidget,
  SwissWorldWidget, ThemesWidget, TicinoWidget, VisitedWidget,
} from '../dashboard/widgets';
import { useAuth } from '../firebase/auth';
import { loadPref, savePref } from '../store/userPrefs';

export { projectHref, useProjects } from '../dashboard/widgets';

const KEY = 'dashboard';

function body(w: Widget): ReactNode {
  switch (w.type) {
    case 'cerca': return <SearchWidget />;
    case 'recenti': return <RecentWidget />;
    case 'gruppo': return <GroupWidget />;
    case 'temi': return <ThemesWidget />;
    case 'raccolte': return <CollectionsWidget />;
    case 'visitati': return <VisitedWidget />;
    case 'ch-mondo': return <SwissWorldWidget />;
    case 'ch-ticino': return <TicinoWidget />;
    case 'ch-europa': return <EuropeWidget />;
    case 'indicatore': return <FeaturedWidget w={w} />;
    case 'confronto': return <CompareWidget w={w} />;
  }
}

export function Dashboard() {
  const auth = useAuth();
  const [layout, setLayout] = useState<Widget[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Widget[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (auth.status === 'loading') return;
    loadPref<Widget[]>(KEY).then((l) => setLayout(l && l.length ? l : DEFAULT_LAYOUT)).catch(() => setLayout(DEFAULT_LAYOUT));
  }, [auth.status]);

  const current = editing ? draft : layout ?? [];
  const start = () => { setDraft(layout ?? DEFAULT_LAYOUT); setEditing(true); setError(null); };
  const finish = async () => {
    setLayout(draft);
    setEditing(false);
    await savePref(KEY, draft).catch(() => setError('La disposizione è stata salvata solo in questo browser: il salvataggio online non è riuscito.'));
  };
  const move = (i: number, d: -1 | 1) => setDraft((l) => {
    const j = i + d;
    if (j < 0 || j >= l.length) return l;
    const n = [...l];
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });
  const update = (id: string, p: Partial<Widget>) => setDraft((l) => l.map((w) => (w.id === id ? { ...w, ...p } : w)));

  return (
    <div className="page">
      <PageHeader
        title="Dashboard"
        intro="La tua scrivania: scegli tu quali blocchi mostrare e in che ordine."
        actions={editing ? (
          <>
            <button className="btn" onClick={() => setDraft(DEFAULT_LAYOUT)}>Ripristina predefinita</button>
            <button className="btn" onClick={() => setEditing(false)}>Annulla</button>
            <button className="btn btn-primary" onClick={finish}>Fatto</button>
          </>
        ) : (
          <button className="btn" onClick={start}>Modifica dashboard</button>
        )}
      />
      {error && <p className="error-text small">{error}</p>}

      {editing && (
        <section className="widget-catalog">
          <div className="panel-title">Aggiungi un blocco</div>
          {(['Base', 'Focus Svizzera', 'Dati'] as const).map((g) => (
            <div key={g} className="widget-catalog-group">
              <div className="muted small">{g}</div>
              <div className="widget-catalog-grid">
                {WIDGETS.filter((w) => w.group === g).map((w) => {
                  const present = draft.some((d) => d.type === w.type);
                  return (
                    <div key={w.type} className={'widget-card' + (present && !w.multiple ? ' present' : '')}>
                      <strong>{w.label}</strong>
                      <span className="small muted">{w.description}</span>
                      <button className="btn btn-small" disabled={present && !w.multiple}
                        onClick={() => setDraft((l) => [...l, { id: newId(), type: w.type, ...(w.type === 'indicatore' ? { mode: 'classifica' as const } : {}) }])}>
                        {present && !w.multiple ? 'Già presente' : 'Aggiungi'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      )}

      {!layout && <p className="muted">Caricamento della dashboard…</p>}
      <div className={'widget-grid' + (editing ? ' editing' : '')}>
        {current.map((w, i) => {
          const info = infoOf(w.type);
          if (!info) return null;
          return (
            <section key={w.id} className={'panel widget' + (info.wide ? ' wide' : '')}>
              {(w.type !== 'cerca' || editing) && (
                <div className="widget-head">
                  <div className="panel-title">{info.label}</div>
                  {editing && (
                    <div className="widget-tools">
                      <button className="btn btn-small" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Sposta prima">↑</button>
                      <button className="btn btn-small" onClick={() => move(i, 1)} disabled={i === current.length - 1} aria-label="Sposta dopo">↓</button>
                      <button className="btn btn-small" onClick={() => setDraft((l) => l.filter((x) => x.id !== w.id))}>Rimuovi</button>
                    </div>
                  )}
                </div>
              )}
              {editing && (w.type === 'indicatore' || w.type === 'confronto') && (
                <div className="widget-config">
                  <IndicatorPicker value={w.indicator} onChange={(r) => update(w.id, { indicator: r })} />
                  {w.type === 'indicatore' && (
                    <select className="input" value={w.mode ?? 'classifica'} onChange={(e) => update(w.id, { mode: e.target.value as Widget['mode'] })}>
                      <option value="classifica">Classifica: primi 10 (Svizzera evidenziata)</option>
                      <option value="andamento">Andamento della Svizzera nel tempo</option>
                    </select>
                  )}
                </div>
              )}
              {editing && !['indicatore', 'confronto', 'cerca'].includes(w.type) ? <p className="muted small">{info.description}</p> : body(w)}
            </section>
          );
        })}
      </div>
      {editing && current.length === 0 && <p className="muted">La dashboard è vuota: aggiungi un blocco dall'elenco qui sopra.</p>}
    </div>
  );
}
