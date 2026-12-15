import { lazy } from 'react';
import type { Sale } from './contract.js';

export const days: readonly Sale[] = [
  { label: 'Mon', value: 34, color: '#3157b7' },
  { label: 'Tue', value: 52, color: '#007776' },
  { label: 'Wed', value: 29, color: '#ab540d' },
  { label: 'Thu', value: 58, color: '#7850ae' },
  { label: 'Fri', value: 43, color: '#bb4059' },
];

export const gallery = {
  area: { name: 'Area', draw: lazy(() => import('./area.js')), channel: 'height',
    tip: 'Follow the daily totals from Monday to Friday. Height shows sales above zero.' },
  spline: { name: 'Spline', draw: lazy(() => import('./spline.js')), channel: 'height',
    tip: 'The curve connects daily totals and stays between them. Only the five dots are measurements.' },
  areaSpline: { name: 'Area spline', draw: lazy(() => import('./areaSpline.js')), channel: 'height',
    tip: 'The shading extends to zero. Follow the smooth curve, then point to a dot to read that day’s sales.' },
  lollipop: { name: 'Lollipop', draw: lazy(() => import('./lollipop.js')), channel: 'height',
    tip: 'Compare the stem heights. Raising one day leaves the other four stems in place.' },
  waterfall: { name: 'Waterfall', draw: lazy(() => import('./waterfall.js')), channel: 'increment',
    tip: 'Each step adds one day of sales to the running total. Pointing reads that day’s contribution.' },
  treemap: { name: 'Treemap', draw: lazy(() => import('./treemap.js')), channel: 'area',
    tip: 'Each rectangle occupies its share of the week. Change one day to see all five areas adjust.' },
  pie: { name: 'Pie', draw: lazy(() => import('./pie.js')), channel: 'angle',
    tip: 'Compare the slices. The angle of each slice represents that day’s share of total sales.' },
  donut: { name: 'Donut', draw: lazy(() => import('./donut.js')), channel: 'angle',
    tip: 'The middle shows total sales. Pointing reads the daily amount behind each slice.' },
} as const;
export type Style = keyof typeof gallery;
export const view = { viewId: 'week', title: 'Daily sales', unit: 'USD thousands', field: 'label' };
