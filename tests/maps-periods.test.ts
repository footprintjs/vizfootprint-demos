import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { GeoFeatureCollection } from 'vizfootprint-ui';
import { loadSnapshot } from '../src/nndss/snapshot.js';
import { allWeeks, observationTable, preparePeriods } from '../web/site/nndss/maps/periods.js';

const geo: GeoFeatureCollection = JSON.parse(readFileSync(new URL('../data/geo/us-states.geo.json', import.meta.url), 'utf8'));

it('keys each observation by period and area and preserves the full reported total', async () => {
  const series = await preparePeriods(geo, loadSnapshot().cells, 'Pertussis');
  expect(series.years.map(({ period, weeks, summary }) => [period, weeks, summary.total])).toEqual([
    ['2025', 52, 8976], ['2026', 34, 2752],
  ]);
  expect(series.years.reduce((sum, year) => sum + year.summary.total, 0)).toBe(series.overall.total);
  const rows = observationTable(series);
  expect(new Set(rows.map(row => row.id)).size).toBe(rows.length);
  expect(rows.filter(r => r.region === 'Ohio').map(r => [r.period, r.value])).toEqual([
    [allWeeks, 1737], ['2025', 1323], ['2026', 414],
  ]);
});

it('keeps a missing year available but never creates a citable zero for an unreported area', async () => {
  const ohio = { jurisdiction: 'Ohio', kind: 'state', disease: 'Mumps', t: '2025-01-04', cases: 0 };
  const series = await preparePeriods(geo, [ohio, ohio, { ...ohio, t: '2026-01-03', cases: null }], 'Mumps');
  expect(series.years.map(y => y.weeks)).toEqual([1, 1]);
  expect(observationTable(series).map(r => [r.period, r.value, r.cells])).toEqual([
    [allWeeks, 0, 1], ['2025', 0, 1],
  ]);
  expect(series.years.at(-1)?.summary.layer.records).toEqual([]);
});
