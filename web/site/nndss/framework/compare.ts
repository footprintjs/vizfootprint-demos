import { layerAddress } from 'vizfootprint/def';
import type { DeskChart } from 'vizfootprint-studio/desk';
import { NETWORK_VIEW, RATE_VIEW } from '../../../../src/nndss/def.js';

/** Keep the map beside one chart at a readable size. The underlying dashboard,
 * links, selections and time bar are shared by every pairing. */
export const companions = [
  ['diseases', 'Cases by disease'], ['weeks', 'Weekly totals'], ['trend', 'Regional trends'],
  [RATE_VIEW, 'Population rates'], ['coverage', 'Reporting status'], ['kinds', 'Area types'],
  [NETWORK_VIEW, 'Reporting network'], ['table', 'Weekly table'],
] as const;

export function compareCharts(charts: readonly DeskChart[], companion: string) {
  return ['map', companion].flatMap(id => charts.filter(c => c.id === id));
}

/** Two readings of the same three reporting-cell counts. */
export const areaAddress = layerAddress('kinds', 'counts');
export function isArea(value: string) { return value === 'kinds-bar' || value === 'kinds-dot'; }
