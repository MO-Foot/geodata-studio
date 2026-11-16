import * as echarts from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { GraphicComponent, GridComponent, LegendComponent, TitleComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([LineChart, BarChart, GridComponent, TooltipComponent, LegendComponent, TitleComponent, GraphicComponent, CanvasRenderer]);

export { echarts };

/** Palette categoriale sobria, leggibile anche in proiezione in aula. */
export const SERIES_COLORS = ['#1f5f99', '#c2562a', '#2f8a5b', '#7a4fa3', '#b38a00', '#2a8a9e', '#a3344d', '#5a6b7b', '#6b8e23', '#d17a00', '#3f4fa0', '#8c564b'];

export const FONT = "'IBM Plex Sans', 'Helvetica Neue', Arial, sans-serif";
