import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { EChartsCoreOption } from 'echarts/core';
import { echarts } from './echarts';

export interface ChartHandle {
  toPng: (pixelRatio?: number) => string | undefined;
}

/** Contenitore minimo per ECharts, con ridimensionamento automatico. */
export const Chart = forwardRef<ChartHandle, { option: EChartsCoreOption; height?: number }>(function Chart({ option, height = 460 }, ref) {
  const el = useRef<HTMLDivElement>(null);
  const inst = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!el.current) return;
    inst.current = echarts.init(el.current, undefined, { renderer: 'canvas' });
    const ro = new ResizeObserver(() => inst.current?.resize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      inst.current?.dispose();
      inst.current = null;
    };
  }, []);

  useEffect(() => {
    inst.current?.setOption(option, { notMerge: true });
  }, [option]);

  useImperativeHandle(ref, () => ({
    toPng: (pixelRatio = 2) => inst.current?.getDataURL({ type: 'png', pixelRatio, backgroundColor: '#ffffff' }),
  }));

  return <div ref={el} style={{ width: '100%', height }} />;
});
