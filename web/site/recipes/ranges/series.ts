import { complete, type RangeDay } from './geometry.js';
import { week } from '../prices/week.js';
import type { RangeStyle } from './plot.js';

export const view = { viewId: 'daily-range', title: 'Daily price ranges', unit: 'USD', field: 'endpoint' };
export const initial = week.map(({ period, low, high }) => ({ period, low, high }));
export type Day = RangeDay;
export const styles = {
  columns: 'Columns', dumbbell: 'Dumbbell', area: 'Band', smooth: 'Smooth band',
} satisfies Record<RangeStyle, string>;

export const endpoint = (period: string, bound: 'low' | 'high') => period + ' · ' + bound;
export function endpoints(rows: readonly Day[]) {
  return rows.filter(complete).flatMap(({ period, low, high }) => [
    { name: endpoint(period, 'low'), period, bound: 'low' as const, price: low, min: 90, max: high - 6 },
    { name: endpoint(period, 'high'), period, bound: 'high' as const, price: high, min: low + 6, max: 122 },
  ]);
}
