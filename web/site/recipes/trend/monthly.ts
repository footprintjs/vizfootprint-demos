import type { BarDatum } from 'vizfootprint-ui/bar';
import type { BandLinePoint } from 'vizfootprint-ui/line';
import type { Month } from '../contract.js';

/** One row per consecutive month, oldest first. A gap keeps its slot on both layers. */
export function monthly(rows: readonly Month[]) {
  // Leave absent readings in the input so Viz reports every omitted mark.
  // An invalid month propagates through exactly the windows that include it.
  const bars: BarDatum[] = rows.map(({ id, label, actual }) => ({
    category: label, count: actual !== null && Number.isFinite(actual) && actual >= 0 ? actual : NaN,
    rowCount: 1, rowIds: [id],
  }));
  const average: BandLinePoint[] = rows.slice(2).map(({ id, label }, i) => ({
    category: label, rowIds: [id],
    value: (bars[i]!.count + bars[i + 1]!.count + bars[i + 2]!.count) / 3,
  }));
  const peak = bars.reduce((max, bar) => Number.isFinite(bar.count) ? Math.max(max, bar.count) : max, 0);
  const categories = rows.map(row => row.label);
  const y = [0, Math.max(1, Math.ceil(peak * 1.1))] as const;
  return { bars, average, domain: { categories, y } };
}
