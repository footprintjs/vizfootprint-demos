import type { Candle } from 'vizfootprint-ui/candlestick';
import { connectScreen } from '../useScreen.js';

// Keep edits independent of the missing-data switch, so restoring a close restores the edited value.
export const week = [
  { period: 'Mon', open: 94,  high: 109, low: 92, close: 105 },
  { period: 'Tue', open: 106, high: 109, low: 95, close: 98 },
  { period: 'Wed', open: 102, high: 106, low: 98, close: 102 },
  { period: 'Thu', open: 106, high: 110, low: 98, close: 100 },
  { period: 'Fri', open: 100, high: 118, low: 97, close: 115 },
] satisfies Candle[];

export const labels = { mean: 'Mean close', median: 'Median close', fixed: 'Price goal' } as const;
export type Guide = keyof typeof labels;

export const prices = { viewId: 'prices', title: 'Daily prices', unit: 'USD' };
export const periodRule = { viewId: 'period-rule', label: 'Period 5', unit: 'period' };
export const priceRule = { viewId: 'price-rule', unit: prices.unit };

export function connectWeek() {
  return connectScreen('synthetic-week', [
    { ...prices, field: 'period' },
    { viewId: periodRule.viewId, unit: periodRule.unit, title: periodRule.label, field: 'reference' },
    { ...priceRule, title: 'Price guide', field: 'reference' },
  ]);
}
