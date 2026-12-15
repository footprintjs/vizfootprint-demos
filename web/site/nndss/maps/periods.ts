import type { GeoFeatureCollection } from 'vizfootprint-ui';
import { prepareMap, type MapRow, type PreparedMap, type WeeklyCell } from './prepare.js';

export const allWeeks = 'All weeks';
export type Observation = MapRow & { period: string; id: string };
export type MapSeries = {
  overall: PreparedMap;
  years: { period: string; weeks: number; summary: PreparedMap }[];
};

/** Calendar year of the week-ending Saturday. Never extrapolate a partial year. */
export async function preparePeriods(geo: GeoFeatureCollection, cells: readonly WeeklyCell[], disease: string): Promise<MapSeries> {
  const selected = cells.filter(cell => cell.disease === disease);
  const periods = [...new Set(selected.map(cell => cell.t.slice(0, 4)))].sort();
  const years = [];
  for (const period of periods) {
    const slice = selected.filter(cell => cell.t.startsWith(period));
    years.push({ period, weeks: new Set(slice.map(cell => cell.t)).size, summary: await prepareMap(geo, slice, disease) });
  }
  return { overall: await prepareMap(geo, selected, disease), years };
}

export function observationTable({ overall, years }: MapSeries): Observation[] {
  return [{ period: allWeeks, summary: overall }, ...years].flatMap(({ period, summary }) =>
    summary.rows.map(row => ({ ...row, period, id: JSON.stringify([period, row.region]) })));
}
