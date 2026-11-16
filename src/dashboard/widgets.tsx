import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Chart } from '../charts/Chart';
import { barOption, lineOption } from '../charts/options';
import { COLLECTIONS } from '../collections';
import { IconChart, IconMap, IconSearch } from '../components/Icons';
import { InfoButton } from '../components/InfoButton';
import { THEME_TILES, tileContent } from '../explore/themes';
import { fmtCompact, fmtDateTime, fmtNumber } from '../lib/format';
import { useAsync, useCatalog, useDetails, useTerritories } from '../lib/hooks';
import { indParam } from '../lib/indicatorRef';
import { rankOf } from '../lib/ranking';
import { territoryName } from '../lib/territories';
import { getProvider } from '../providers/registry';
import type { Observation, ProviderId, SeriesData } from '../providers/types';
import { projectStore, type Project } from '../store/projects';
import { topViewed } from '../store/stats';
import type { Widget } from './types';

/* ---------- utilità ---------- */

const href = (provider: ProviderId, code: string, page: 'carte' | 'grafici' | 'esplora') =>
  `/${page}?ind=${encodeURIComponent(indParam(provider, code))}`;

/** Scarica più serie con al massimo 4 richieste contemporanee; restituisce i risultati man mano. */
function useManySeries(refs: { provider: ProviderId; code: string }[]) {
  const [res, setRes] = useState<Record<string, SeriesData | Error>>({});
  const key = refs.map((r) => r.provider + ':' + r.code).join('|');
  useEffect(() => {
    let cancelled = false;
    setRes({});
    const queue = [...refs];
    const worker = async () => {
      for (let r = queue.shift(); r; r = queue.shift()) {
        const k = r.provider + ':' + r.code;
        let v: SeriesData | Error;
        try { v = await getProvider(r.provider).getData(r.code); } catch (e) { v = e as Error; }
        if (cancelled) return;
        setRes((prev) => ({ ...prev, [k]: v }));
      }
    };
    void Promise.all([worker(), worker(), worker(), worker()]);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return res;
}

function lastOf(obs: Observation[], geo: string) {
  return obs.filter((o) => o.geo === geo && o.value != null).sort((a, b) => b.year - a.year)[0];
}
function valueAt(obs: Observation[], geo: string, year: number) {
  return obs.find((o) => o.geo === geo && o.year === year && o.value != null)?.value ?? null;
}

function Sparkline({ obs, geo }: { obs: Observation[]; geo: string }) {
  const pts = obs.filter((o) => o.geo === geo && o.value != null).sort((a, b) => a.year - b.year).slice(-20);
  if (pts.length < 3) return <span className="spark-empty" />;
  const xs = pts.map((p) => p.year), ys = pts.map((p) => p.value as number);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const W = 90, H = 26;
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${(((p.year - x0) / (x1 - x0 || 1)) * W).toFixed(1)},${(H - 2 - (((p.value as number) - y0) / (y1 - y0 || 1)) * (H - 4)).toFixed(1)}`).join(' ');
  return (
    <svg className="spark" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-label={`Andamento ${x0}–${x1}`}>
      <path d={d} fill="none" stroke="var(--lake)" strokeWidth={1.6} />
    </svg>
  );
}

const Pending = ({ n, total }: { n: number; total: number }) =>
  n < total ? <p className="muted small">Download dei dati: {n} di {total}…</p> : null;

/* ---------- blocchi base ---------- */

export function SearchWidget() {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  return (
    <form className="search-input large" onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav(`/esplora?q=${encodeURIComponent(q.trim())}`); }}>
      <IconSearch />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Che cosa stai cercando? Es. popolazione urbana, emissioni di CO2…" />
      <button className="btn btn-primary" type="submit">Cerca</button>
    </form>
  );
}

export function projectHref(p: Project) {
  return `${p.type === 'carta' ? '/carte' : '/grafici'}?progetto=${encodeURIComponent(p.id)}`;
}

export function useProjects() {
  const [list, setList] = useState<Project[]>([]);
  useEffect(() => {
    const load = () => projectStore.list().then(setList);
    load();
    window.addEventListener('geodata:projects', load);
    return () => window.removeEventListener('geodata:projects', load);
  }, []);
  return list;
}

function ProjectList({ list, empty }: { list: Project[]; empty: string }) {
  if (!list.length) return <p className="muted small">{empty}</p>;
  return (
    <ul className="project-list">
      {list.slice(0, 7).map((p) => (
        <li key={p.id}>
          <Link to={projectHref(p)}>
            {p.type === 'carta' ? <IconMap /> : <IconChart />}
            <span className="grow">{p.title}{p.ownerUid && p.ownerUid !== projectStore.currentUid && <span className="muted small">, di {p.ownerName}</span>}</span>
            <span className="muted small">{fmtDateTime(p.updatedAt)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function RecentWidget() {
  const all = useProjects();
  const mine = all.filter((p) => !p.ownerUid || p.ownerUid === projectStore.currentUid);
  return (
    <>
      <ProjectList list={mine} empty="Ancora nessun progetto. Le carte e i grafici che salvi compaiono qui." />
      {mine.length > 7 && <Link to="/archivio" className="small">Apri l'archivio completo</Link>}
    </>
  );
}

export function GroupWidget() {
  const all = useProjects();
  const others = all.filter((p) => p.ownerUid && p.ownerUid !== projectStore.currentUid);
  return <ProjectList list={others} empty={projectStore.shared ? 'Nessun progetto condiviso dai colleghi per ora.' : 'Accedi con il tuo account per vedere i progetti del gruppo.'} />;
}

export function ThemesWidget() {
  const cat = useCatalog();
  return (
    <div className="dash-themes">
      {THEME_TILES.map((t) => {
        const n = cat.data ? tileContent(t, cat.data.catalog, cat.data.index).total : null;
        return (
          <Link key={t.id} to={`/esplora?tema=${t.id}`} className="dash-theme">
            <span>{t.label}</span>
            {n != null && <span className="muted small">{n} indicatori</span>}
          </Link>
        );
      })}
    </div>
  );
}

export function CollectionsWidget() {
  return (
    <>
      {COLLECTIONS.map((c) => (
        <div key={c.id}>
          <p className="small muted">{c.description}</p>
          <ul className="quick-list">
            {c.indicators.map((i) => (
              <li key={i.code}>
                <span className="grow">{i.label}<span className="muted small">, {i.unit}</span></span>
                <Link className="btn btn-small" to={`/grafici?ind=${encodeURIComponent(i.code)}`}>Grafico</Link>
                <Link className="btn btn-small" to={`/carte?ind=${encodeURIComponent(i.code)}`}>Carta</Link>
              </li>
            ))}
          </ul>
          <Link className="btn btn-primary btn-small" to={`/grafici/confronto?raccolta=${c.id}`}>Confronta i paesi</Link>
        </div>
      ))}
    </>
  );
}

export function VisitedWidget() {
  const top = useAsync(() => topViewed(10), []);
  if (top.loading) return <p className="muted small">Caricamento…</p>;
  if (top.error) return <p className="muted small">{/permission/i.test(top.error) ? 'Il contatore non è ancora attivo: l\'amministratore deve pubblicare le nuove regole di Firebase.' : top.error}</p>;
  if (!top.data?.length) return <p className="muted small">Ancora nessuna apertura registrata. Il contatore parte da oggi.</p>;
  return (
    <>
      <ol className="visited-list">
        {top.data.map((v) => {
          let to = '/';
          if (v.kind === 'progetto') to = `${v.type === 'grafico' ? '/grafici' : '/carte'}?progetto=${encodeURIComponent(v.ref)}`;
          else to = `/esplora?ind=${encodeURIComponent(v.ref.startsWith('worldbank:') ? v.ref.slice(10) : v.ref)}`;
          return (
            <li key={v.key}>
              <Link to={to} className="grow">{v.kind === 'progetto' ? (v.type === 'grafico' ? <IconChart /> : <IconMap />) : null}{v.title}</Link>
              <span className="visit-count" title="Numero di aperture">{v.count}</span>
            </li>
          );
        })}
      </ol>
      <p className="muted small">Aperture di indicatori e di progetti condivisi da parte di tutto il gruppo (al massimo una volta ogni 10 minuti per persona).</p>
    </>
  );
}

/* ---------- Focus Svizzera ---------- */

const CH_WORLD: { code: string; label: string; better?: 'alto' | 'basso' }[] = [
  { code: 'SP.POP.TOTL', label: 'Popolazione' },
  { code: 'EN.POP.DNST', label: 'Densità (ab./km²)' },
  { code: 'SP.POP.65UP.TO.ZS', label: '65 anni e più (%)' },
  { code: 'SP.DYN.TFRT.IN', label: 'Figli per donna' },
  { code: 'SP.DYN.LE00.IN', label: 'Speranza di vita (anni)' },
  { code: 'SM.POP.TOTL.ZS', label: 'Nati all\'estero (%)' },
  { code: 'SP.URB.TOTL.IN.ZS', label: 'Popolazione urbana (%)' },
  { code: 'NY.GDP.PCAP.CD', label: 'PIL pro capite (US$)' },
  { code: 'NY.GDP.PCAP.PP.CD', label: 'PIL pro capite PPA ($ int.)' },
  { code: 'NY.GDP.MKTP.KD.ZG', label: 'Crescita del PIL (%)' },
  { code: 'SL.UEM.TOTL.ZS', label: 'Disoccupazione (%, ILO)' },
  { code: 'FP.CPI.TOTL.ZG', label: 'Inflazione (%)' },
  { code: 'NE.TRD.GNFS.ZS', label: 'Commercio (% del PIL)' },
  { code: 'EG.FEC.RNEW.ZS', label: 'Energia rinnovabile (% consumi)' },
  { code: 'AG.LND.FRST.ZS', label: 'Foreste (% superficie)' },
];

export function SwissWorldWidget() {
  const terr = useTerritories();
  const refs = useMemo(() => CH_WORLD.map((c) => ({ provider: 'worldbank' as ProviderId, code: c.code })), []);
  const res = useManySeries(refs);
  const countries = useMemo(() => new Set(terr.data?.countries.map((c) => c.code) ?? []), [terr.data]);
  const done = Object.keys(res).length;
  return (
    <>
      <Pending n={done} total={refs.length} />
      <table className="dash-table">
        <thead><tr><th>Indicatore</th><th className="num">Valore</th><th>Anno</th><th>Posizione</th><th>Tendenza</th></tr></thead>
        <tbody>
          {CH_WORLD.map((c) => {
            const s = res['worldbank:' + c.code];
            if (!s) return <tr key={c.code}><td>{c.label}</td><td colSpan={4} className="muted small">…</td></tr>;
            if (s instanceof Error) return <tr key={c.code}><td>{c.label}</td><td colSpan={4} className="muted small">non disponibile</td></tr>;
            const r = terr.data ? rankOf(s.observations, 'CHE', (g) => countries.has(g)) : null;
            return (
              <tr key={c.code}>
                <td><Link to={href('worldbank', c.code, 'grafici') + '&tipo=barre'}>{c.label}</Link></td>
                <td className="num">{r ? (Math.abs(r.value) >= 1e5 ? fmtCompact(r.value) : fmtNumber(r.value, 1)) : '—'}</td>
                <td className="muted">{r?.year ?? ''}</td>
                <td>{r ? <><strong>{r.rank}°</strong> <span className="muted small">su {r.n}</span></> : '—'}</td>
                <td><Sparkline obs={s.observations} geo="CHE" /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="muted small">Fonte: World Bank Open Data. Posizione dal valore più alto tra i paesi con dati nello stesso anno (1° non significa sempre «meglio»).</p>
    </>
  );
}

const TI_DEFS: { code: string; label: string }[] = [
  { code: 'BFS.POP', label: 'Popolazione residente' },
  { code: 'BFS.DENS', label: 'Densità (ab./km²)' },
  { code: 'BFS.FOREIGN', label: 'Stranieri (%)' },
  { code: 'BFS.BORNABROAD', label: 'Nati all\'estero (%)' },
  { code: 'BFS.Y019', label: '0–19 anni (%)' },
  { code: 'BFS.Y65', label: '65 anni e più (%)' },
  { code: 'BFS.Y80', label: '80 anni e più (%)' },
];

export function TicinoWidget() {
  const refs = useMemo(() => TI_DEFS.map((d) => ({ provider: 'bfs' as ProviderId, code: d.code })), []);
  const res = useManySeries(refs);
  const done = Object.keys(res).length;
  return (
    <>
      <Pending n={done} total={refs.length} />
      {done < refs.length && <p className="muted small">I dati dell'UST la prima volta possono richiedere fino a un minuto.</p>}
      <table className="dash-table">
        <thead><tr><th>Indicatore</th><th className="num">Ticino</th><th className="num">Svizzera</th><th>Tra i Cantoni</th></tr></thead>
        <tbody>
          {TI_DEFS.map((d) => {
            const s = res['bfs:' + d.code];
            if (!s || s instanceof Error) return <tr key={d.code}><td>{d.label}</td><td colSpan={3} className="muted small">{s ? 'non disponibile' : '…'}</td></tr>;
            const ti = lastOf(s.observations, 'ct:21');
            const ch = ti ? valueAt(s.observations, 'CH', ti.year) : null;
            const r = rankOf(s.observations, 'ct:21', (g) => g.startsWith('ct:'));
            const fmt = (v: number | null) => (v == null ? '—' : v >= 1e5 ? fmtCompact(v) : fmtNumber(v, 1));
            return (
              <tr key={d.code}>
                <td><Link to={href('bfs', d.code, 'carte')}>{d.label}</Link> <span className="muted small">{ti?.year}</span></td>
                <td className="num"><strong>{fmt(ti?.value ?? null)}</strong></td>
                <td className="num">{fmt(ch)}</td>
                <td>{r ? <>{r.rank}° <span className="muted small">su {r.n}</span></> : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="muted small">Fonte: UST, STATPOP; densità calcolata da GeoData Studio. Posizione dal valore più alto.</p>
    </>
  );
}

const EU_DEFS: { code: string; label: string }[] = [
  { code: 'ES.GDPPPS', label: 'PIL pro capite (PPS)' },
  { code: 'ES.UNEMP', label: 'Disoccupazione (%)' },
  { code: 'ES.EMPRT', label: 'Tasso di occupazione 20–64 (%)' },
  { code: 'ES.MEDAGE', label: 'Età mediana (anni)' },
  { code: 'ES.Y65', label: '65 anni e più (%)' },
  { code: 'ES.DENS', label: 'Densità (ab./km²)' },
  { code: 'ES.FORBORN', label: 'Nati all\'estero, 15–64 (%)' },
];

export function EuropeWidget() {
  const refs = useMemo(() => EU_DEFS.map((d) => ({ provider: 'eurostat' as ProviderId, code: d.code })), []);
  const res = useManySeries(refs);
  const fmt = (v: number | null) => (v == null ? '—' : v >= 1e5 ? fmtCompact(v) : fmtNumber(v, 1));
  return (
    <>
      <Pending n={Object.keys(res).length} total={refs.length} />
      <table className="dash-table">
        <thead><tr><th>Indicatore</th><th className="num">Svizzera</th><th className="num">Ticino</th><th className="num">UE 27</th></tr></thead>
        <tbody>
          {EU_DEFS.map((d) => {
            const s = res['eurostat:' + d.code];
            if (!s || s instanceof Error) return <tr key={d.code}><td>{d.label}</td><td colSpan={3} className="muted small">{s ? 'non disponibile' : '…'}</td></tr>;
            const ch = lastOf(s.observations, 'CH');
            const y = ch?.year ?? lastOf(s.observations, 'EU27_2020')?.year;
            return (
              <tr key={d.code}>
                <td><Link to={href('eurostat', d.code, 'carte')}>{d.label}</Link> <span className="muted small">{y}</span></td>
                <td className="num"><strong>{fmt(ch?.value ?? null)}</strong></td>
                <td className="num">{y ? fmt(valueAt(s.observations, 'CH07', y)) : '—'}</td>
                <td className="num">{y ? fmt(valueAt(s.observations, 'EU27_2020', y)) : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="muted small">Fonte: Eurostat, statistiche regionali. Ticino = regione NUTS 2 CH07. «—» se il dato non è pubblicato per quell'anno.</p>
    </>
  );
}

/* ---------- blocchi con indicatore a scelta ---------- */

export function FeaturedWidget({ w }: { w: Widget }) {
  const ind = w.indicator;
  const details = useDetails(ind?.provider, ind?.code);
  const terr = useTerritories();
  const res = useManySeries(useMemo(() => (ind ? [{ provider: ind.provider, code: ind.code }] : []), [ind]));
  if (!ind) return <p className="muted small">Clicca «Modifica dashboard» e scegli un indicatore per questo blocco.</p>;
  const s = res[ind.provider + ':' + ind.code];
  const swiss = ind.provider === 'bfs' ? 'ct:21' : ind.provider === 'eurostat' ? 'CH' : 'CHE';
  let option = null;
  if (s && !(s instanceof Error) && terr.data) {
    const countries = new Set(terr.data.countries.map((c) => c.code));
    const isUnit = (g: string) => (ind.provider === 'bfs' ? g.startsWith('ct:') : ind.provider === 'eurostat' ? g.length === 4 && !g.startsWith('EU') : countries.has(g));
    if (w.mode === 'andamento') {
      const pts = s.observations.filter((o) => o.geo === swiss && o.value != null).sort((a, b) => a.year - b.year);
      option = lineOption({ title: '', sourceLines: [], years: pts.map((p) => p.year), series: [{ name: ind.provider === 'bfs' ? 'Ticino' : 'Svizzera', values: pts.map((p) => p.value) }] });
    } else {
      const last = Math.max(...s.observations.filter((o) => o.value != null && isUnit(o.geo)).map((o) => o.year));
      const rows = s.observations.filter((o) => o.year === last && o.value != null && isUnit(o.geo)).sort((a, b) => (b.value as number) - (a.value as number));
      const top = rows.slice(0, 10);
      const own = rows.findIndex((o) => o.geo === swiss);
      if (own >= 10) top.push(rows[own]);
      const name = (o: Observation) => (ind.provider === 'worldbank' || ind.provider === 'sdg' ? territoryName(o.geo, terr.data, o.geoNameSource) : o.geoNameSource);
      option = barOption({ title: '', subtitle: '', sourceLines: [], items: top.map((o) => ({ name: `${rows.indexOf(o) + 1}. ${name(o)}`, value: o.value as number, highlight: o.geo === swiss })) });
      (option as { title?: unknown }).title = { text: String(last), left: 'right', top: 0, textStyle: { fontSize: 12, color: '#6d7b82', fontWeight: 400 } };
      (option as { grid: { top: number } }).grid.top = 24;
    }
  }
  return (
    <>
      <div className="featured-head">
        <Link to={href(ind.provider, ind.code, w.mode === 'andamento' ? 'grafici' : 'carte')} className="featured-name">{details.data?.name ?? ind.name}</Link>
        <InfoButton details={details.data} />
      </div>
      {!s && <p className="muted small">Caricamento…</p>}
      {s instanceof Error && <p className="error-text small">{s.message}</p>}
      {option && <Chart option={option} height={300} />}
    </>
  );
}

const NEIGHBOURS: Record<string, { geos: string[]; label: string }> = {
  default: { geos: ['CHE', 'ITA', 'DEU', 'FRA', 'AUT'], label: '' },
  eurostat: { geos: ['CH', 'IT', 'DE', 'FR', 'AT'], label: '' },
};

export function CompareWidget({ w }: { w: Widget }) {
  const ind = w.indicator;
  const details = useDetails(ind?.provider, ind?.code);
  const terr = useTerritories();
  const res = useManySeries(useMemo(() => (ind ? [{ provider: ind.provider, code: ind.code }] : []), [ind]));
  if (!ind) return <p className="muted small">Clicca «Modifica dashboard» e scegli un indicatore per questo blocco.</p>;
  if (ind.provider === 'bfs') return <p className="muted small">Gli indicatori UST riguardano solo la Svizzera: scegli un indicatore mondiale o europeo.</p>;
  const s = res[ind.provider + ':' + ind.code];
  const geos = (NEIGHBOURS[ind.provider] ?? NEIGHBOURS.default).geos;
  let option = null;
  if (s && !(s instanceof Error)) {
    const obs = s.observations.filter((o) => geos.includes(o.geo) && o.value != null);
    const years = [...new Set(obs.map((o) => o.year))].sort((a, b) => a - b).slice(-30);
    option = lineOption({
      title: '', sourceLines: [], years,
      series: geos.map((g) => ({
        name: ind.provider === 'eurostat' ? obs.find((o) => o.geo === g)?.geoNameSource ?? g : territoryName(g, terr.data),
        values: years.map((y) => valueAt(obs, g, y)),
      })).filter((x) => x.values.some((v) => v != null)),
    });
  }
  return (
    <>
      <div className="featured-head">
        <Link to={href(ind.provider, ind.code, 'grafici')} className="featured-name">{details.data?.name ?? ind.name}</Link>
        <InfoButton details={details.data} />
      </div>
      {!s && <p className="muted small">Caricamento…</p>}
      {s instanceof Error && <p className="error-text small">{s.message}</p>}
      {option && <Chart option={option} height={300} />}
    </>
  );
}
