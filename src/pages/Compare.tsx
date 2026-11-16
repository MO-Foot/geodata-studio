import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { EChartsCoreOption } from 'echarts/core';
import { Chart, type ChartHandle } from '../charts/Chart';
import { FONT, SERIES_COLORS } from '../charts/echarts';
import { getCollection } from '../collections';
import { ErrorBox, Loading } from '../components/Feedback';
import { IconDownload } from '../components/Icons';
import { PageHeader } from '../components/Layout';
import { TerritoryPicker } from '../components/TerritoryPicker';
import { dataUrlToBlob, download, exportCsv, slug } from '../lib/export';
import { fmtCompact, fmtDate, fmtNumber } from '../lib/format';
import { useAsync, useTerritories } from '../lib/hooks';
import { territoryName } from '../lib/territories';
import { getProvider } from '../providers/registry';
import type { SeriesData } from '../providers/types';
import { useSettings } from '../store/settings';

/** Confronto di più paesi su tutti gli indicatori di una raccolta, in un'unica tavola esportabile. */
export function Compare() {
  const [params, setParams] = useSearchParams();
  const col = getCollection(params.get('raccolta'));
  const { settings } = useSettings();
  const terr = useTerritories();
  const territories = (params.get('paesi')?.split(',').filter(Boolean) ?? col.defaultTerritories).slice(0, 8);
  const [from, setFrom] = useState(2000);
  const chartRef = useRef<ChartHandle>(null);

  const setTerritories = (t: string[]) => {
    const next = new URLSearchParams(params);
    next.set('raccolta', col.id);
    next.set('paesi', t.join(','));
    setParams(next, { replace: true });
  };

  // Le serie complete sono già in cache se usate altrove; il primo download può richiedere tempo.
  const [attempt, setAttempt] = useState(0);
  // Ogni indicatore è indipendente: se uno non arriva, gli altri vengono comunque mostrati.
  const data = useAsync<(SeriesData | null)[]>(
    () =>
      Promise.allSettled(
        col.indicators.map((i) => {
          const p = getProvider(i.provider);
          return p.getDataFor ? p.getDataFor(i.code, territories) : p.getData(i.code);
        }),
      ).then((r) => {
        if (r.every((x) => x.status === 'rejected')) throw (r[0] as PromiseRejectedResult).reason;
        return r.map((x) => (x.status === 'fulfilled' ? x.value : null));
      }),
    [col.id, territories.join(','), attempt],
  );
  const failed = data.data ? col.indicators.filter((_, i) => !data.data![i]) : [];

  const built = useMemo(() => {
    if (!data.data || !terr.data) return null;
    const ok = data.data.filter((s): s is SeriesData => !!s);
    const toYear = Math.max(...ok.flatMap((s) => s.observations.filter((o) => o.value != null).map((o) => o.year)));
    const years: number[] = [];
    for (let y = from; y <= toYear; y++) years.push(y);
    const names = territories.map((t) => territoryName(t, terr.data));
    const n = col.indicators.length;
    const cols = 2;
    const rows = Math.ceil(n / cols);
    const top = 128;
    const cellH = 250;
    const gapY = 64;
    const height = top + rows * (cellH + gapY) + 70;

    const grids: object[] = [], xAxis: object[] = [], yAxis: object[] = [], series: object[] = [], titles: object[] = [];
    col.indicators.forEach((ind, i) => {
      const r = Math.floor(i / cols), c = i % cols;
      const left = c === 0 ? '6%' : '56%';
      const y0 = top + r * (cellH + gapY);
      grids.push({ left, width: '38%', top: y0 + 34, height: cellH - 34, containLabel: true });
      titles.push({ text: ind.label, subtext: ind.unit, left: c === 0 ? '6%' : '56%', top: y0 - 6,
        textStyle: { fontFamily: FONT, fontSize: 15, fontWeight: 600, color: '#1d2a30' },
        subtextStyle: { fontFamily: FONT, fontSize: 12, color: '#56656e' }, itemGap: 2 });
      xAxis.push({ gridIndex: i, type: 'category', data: years.map(String), boundaryGap: false, axisLabel: { color: '#56656e', fontSize: 11 }, axisLine: { lineStyle: { color: '#9aa6ad' } } });
      yAxis.push({ gridIndex: i, type: 'value', scale: true, axisLabel: { formatter: (v: number) => fmtCompact(v), color: '#56656e', fontSize: 11 }, splitLine: { lineStyle: { color: '#e6eae7' } } });
      const s = data.data![i];
      if (!s) {
        titles.push({ text: 'Dati non disponibili al momento', left: c === 0 ? '12%' : '62%', top: y0 + cellH / 2, textStyle: { fontFamily: FONT, fontSize: 13, fontWeight: 400, color: '#9c3550' } });
        return;
      }
      territories.forEach((t, k) => {
        const m = new Map(s.observations.filter((o) => o.geo === t).map((o) => [o.year, o.value]));
        series.push({
          name: names[k], type: 'line', xAxisIndex: i, yAxisIndex: i, showSymbol: false, connectNulls: false,
          lineStyle: { width: 2 }, color: SERIES_COLORS[k % SERIES_COLORS.length],
          data: years.map((y) => m.get(y) ?? null),
        });
      });
    });

    const lastUpdated = ok.map((s) => s.lastUpdated).filter(Boolean).sort().pop();
    const sourceLines = [
      `Fonte: World Bank Open Data, World Development Indicators.`,
      `Indicatori: ${col.indicators.map((i) => i.code).join(', ')}.`,
      `Dati aggiornati dalla fonte il ${fmtDate(lastUpdated)}; consultati il ${fmtDate(ok[0].retrievedAt)}; elaborazione: ${settings.author.trim() || 'GeoData Studio'}.`,
    ];

    const option: EChartsCoreOption = {
      textStyle: { fontFamily: FONT },
      title: [
        { text: `${col.name}: confronto tra paesi`, subtext: `${from}–${toYear}`, left: '6%', top: 8,
          textStyle: { fontFamily: FONT, fontSize: 20, fontWeight: 600, color: '#1d2a30' }, subtextStyle: { fontFamily: FONT, fontSize: 13, color: '#56656e' } },
        ...titles,
      ],
      legend: { top: 66, left: '6%', data: names, textStyle: { fontFamily: FONT, color: '#1d2a30' }, itemWidth: 18 },
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => (typeof v === 'number' ? fmtNumber(v) : '—') },
      grid: grids, xAxis, yAxis, series,
      graphic: sourceLines.map((t, k) => ({ type: 'text', left: '6%', bottom: 14 + (sourceLines.length - 1 - k) * 16, style: { text: t, fill: '#56656e', font: `11.5px ${FONT}` } })),
    };

    // Tabella: ultimo valore disponibile per paese e indicatore
    const table = col.indicators.map((ind, i) => ({
      ind,
      cells: territories.map((t) => {
        const last = data.data![i]?.observations.filter((o) => o.geo === t && o.value != null).sort((a, b) => b.year - a.year)[0];
        return last ? { value: last.value as number, year: last.year } : null;
      }),
    }));
    return { option, height, table, names, toYear };
  }, [data.data, terr.data, territories.join(','), from, col, settings.author]);

  const exportTableCsv = () => {
    if (!built) return;
    exportCsv(
      [['indicatore', 'codice', 'unità', ...built.names.flatMap((n) => [n, `${n} (anno)`])],
        ...built.table.map((r) => [r.ind.label, r.ind.code, r.ind.unit, ...r.cells.flatMap((c) => [c?.value ?? null, c?.year ?? null])])],
      `${slug(col.name)}_ultimi-valori.csv`,
    );
  };

  return (
    <div className="page">
      <PageHeader
        title={`Confronto: ${col.name.toLowerCase()}`}
        intro={`${col.description} Scegli fino a 8 paesi o aggregati: i cinque indicatori vengono mostrati insieme in una tavola esportabile.`}
        actions={<Link className="btn" to="/grafici">Torna a Grafici</Link>}
      />
      <div className="lab-grid">
        <aside className="controls">
          <div className="field">
            <label>Indicatori della raccolta</label>
            <ol className="collection-list">
              {col.indicators.map((i) => (
                <li key={i.code}>
                  <span>{i.label}</span>
                  <span className="code">{i.code}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="field">
            <label>Dal</label>
            <select value={from} onChange={(e) => setFrom(Number(e.target.value))}>
              {[1960, 1970, 1980, 1990, 2000, 2010, 2015].map((y) => <option key={y}>{y}</option>)}
            </select>
          </div>
          {terr.data && (
            <div className="field">
              <label>Paesi</label>
              <TerritoryPicker territories={terr.data} selected={territories} onChange={setTerritories} max={8} />
            </div>
          )}
          <div className="export-box">
            <div className="panel-title">Esporta</div>
            <div className="btn-row">
              <button className="btn" disabled={!built} onClick={() => {
                const url = chartRef.current?.toPng(settings.pngScale);
                if (url) download(dataUrlToBlob(url), `${slug(col.name)}_confronto.png`);
              }}><IconDownload /> Tavola PNG</button>
              <button className="btn" disabled={!built} onClick={exportTableCsv}><IconDownload /> Ultimi valori CSV</button>
            </div>
          </div>
        </aside>
        <section className="canvas">
          {(data.loading || terr.loading) && <Loading label="Download dei cinque indicatori dalla World Bank…" />}
          {data.error && <ErrorBox message={data.error} onRetry={() => setAttempt((a) => a + 1)} />}
          {failed.length > 0 && (
            <ErrorBox
              message={`Non è stato possibile scaricare: ${failed.map((f) => f.label).join(', ')}. Il server della World Bank può essere temporaneamente sovraccarico.`}
              onRetry={() => setAttempt((a) => a + 1)}
            />
          )}
          {built && (
            <>
              <div className="chart-frame">
                <Chart ref={chartRef} option={built.option} height={built.height} />
              </div>
              <div className="panel" style={{ marginTop: 22 }}>
                <div className="panel-title">Ultimo valore disponibile</div>
                <div className="table-scroll">
                  <table className="table compact">
                    <thead>
                      <tr><th>Indicatore</th>{built.names.map((n) => <th key={n} className="right">{n}</th>)}</tr>
                    </thead>
                    <tbody>
                      {built.table.map((r) => (
                        <tr key={r.ind.code}>
                          <td><strong>{r.ind.label}</strong><div className="muted small">{r.ind.unit}</div></td>
                          {r.cells.map((c, k) => (
                            <td key={k} className="right">
                              {c ? <>{fmtNumber(c.value)}<div className="muted small">{c.year}</div></> : <span className="muted">—</span>}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="hint">Gli anni possono differire da un paese all'altro: per ciascuno è indicato l'anno del dato più recente.</p>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
