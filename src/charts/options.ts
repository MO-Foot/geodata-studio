import type { EChartsCoreOption } from 'echarts/core';
import { fmtCompact, fmtNumber } from '../lib/format';
import { FONT, SERIES_COLORS } from './echarts';

interface Common {
  title: string;
  subtitle?: string;
  sourceLines: string[];
}

const textStyle = { fontFamily: FONT, color: '#22303d' };

function frame(c: Common, bottomExtra = 0): Partial<EChartsCoreOption> {
  return {
    textStyle,
    title: {
      text: c.title,
      subtext: c.subtitle,
      left: 16,
      top: 10,
      textStyle: { fontFamily: FONT, fontSize: 18, fontWeight: 600, color: '#14212e' },
      subtextStyle: { fontFamily: FONT, fontSize: 13, color: '#4a5866' },
    },
    graphic: c.sourceLines.map((line, i) => ({
      type: 'text',
      left: 16,
      bottom: 8 + (c.sourceLines.length - 1 - i) * 15 + bottomExtra,
      style: { text: line, fill: '#5b6876', font: `11px ${FONT}` },
    })),
  };
}

export function lineOption(
  c: Common & { years: number[]; series: { name: string; values: (number | null)[] }[]; unit?: string; projectionFrom?: number; sparse?: boolean },
): EChartsCoreOption {
  return {
    ...frame(c),
    color: SERIES_COLORS,
    tooltip: {
      trigger: 'axis',
      valueFormatter: (v: unknown) => (typeof v === 'number' ? fmtNumber(v) : '—'),
    },
    legend: { type: 'scroll', top: !c.title ? 4 : c.subtitle ? 64 : 46, left: 16, right: 16, textStyle },
    grid: { left: 70, right: 30, top: !c.title ? 52 : c.subtitle ? 122 : 104, bottom: 40 + c.sourceLines.length * 15 + 10, containLabel: false },
    xAxis: { type: 'category', data: c.years.map(String), boundaryGap: false, axisLine: { lineStyle: { color: '#9aa6b2' } } },
    yAxis: {
      type: 'value',
      name: c.unit,
      nameTextStyle: { color: '#4a5866', align: 'left' },
      scale: true,
      axisLabel: { formatter: (v: number) => fmtCompact(v) },
      splitLine: { lineStyle: { color: '#e6eaee' } },
    },
    series: c.series.map((s, i) => ({
      name: s.name,
      type: 'line',
      data: s.values,
      // serie con pochi anni di riferimento (UNdata): punti visibili e collegati
      showSymbol: !!c.sparse,
      connectNulls: !!c.sparse,
      lineStyle: { width: 2 },
      emphasis: { focus: 'series' },
      // proiezioni (es. ONU-WPP dal 2024): fascia grigia con etichetta
      ...(i === 0 && c.projectionFrom != null && c.years.some((y) => y >= c.projectionFrom!)
        ? { markArea: { silent: true, itemStyle: { color: 'rgba(120,135,150,0.10)' }, label: { show: true, position: 'insideTop', color: '#5b6876', fontSize: 11, formatter: 'Proiezioni' },
            data: [[{ xAxis: String(Math.max(c.projectionFrom, c.years[0])) }, { xAxis: String(c.years.at(-1)) }]] } }
        : {}),
    })),
  };
}

export function barOption(
  c: Common & { items: { name: string; value: number; highlight?: boolean }[]; unit?: string },
): EChartsCoreOption {
  const items = [...c.items].reverse(); // in ECharts la categoria 0 è in basso
  return {
    ...frame(c),
    tooltip: { trigger: 'item', valueFormatter: (v: unknown) => (typeof v === 'number' ? fmtNumber(v) : '—') },
    grid: { left: 16, right: 70, top: c.subtitle ? 86 : 66, bottom: 30 + c.sourceLines.length * 15 + 10, containLabel: true },
    xAxis: {
      type: 'value',
      name: c.unit,
      nameLocation: 'end',
      nameTextStyle: { color: '#4a5866' },
      axisLabel: { formatter: (v: number) => fmtCompact(v) },
      splitLine: { lineStyle: { color: '#e6eaee' } },
    },
    yAxis: { type: 'category', data: items.map((i) => i.name), axisLabel: { color: '#22303d' } },
    series: [
      {
        type: 'bar',
        data: items.map((i) => ({ value: i.value, itemStyle: { color: i.highlight ? '#b4552d' : '#1f5f7a' } })),
        barMaxWidth: 26,
        label: { show: true, position: 'right', formatter: (p: { value: number }) => fmtCompact(p.value), color: '#22303d', fontSize: 11 },
      },
    ],
  };
}
