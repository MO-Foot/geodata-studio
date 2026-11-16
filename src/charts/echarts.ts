import * as echarts from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { GraphicComponent, GridComponent, LegendComponent, TitleComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([LineChart, BarChart, GridComponent, TooltipComponent, LegendComponent, TitleComponent, GraphicComponent, CanvasRenderer]);

export { echarts };

/** Palette categoriale sobria, leggibile anche in proiezione in aula. */
export const SERIES_COLORS = ['#1f5f7a', '#b4552d', '#4e7a5a', '#6b4f8f', '#a67c00', '#2f8f9d', '#9c3550', '#56656e', '#7a8f2c', '#c77800', '#3b4f9a', '#7d5a46'];

export const FONT = "'Fira Sans', 'Helvetica Neue', Arial, sans-serif";
