import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { GeoFeatureCollection, GeoRing } from 'vizfootprint-ui';
import { loadSnapshot } from '../src/nndss/snapshot.js';
import { labelPoint } from '../web/site/nndss/maps/labels.js';
import { mapLeader } from '../web/site/nndss/framework/map.js';
import { prepareMap } from '../web/site/nndss/maps/prepare.js';

const square = (a: number, b: number): GeoRing => [[a, a], [b, a], [b, b], [a, b], [a, a]];
const outlines: GeoFeatureCollection = {
  type: 'FeatureCollection',
  features: ['A', 'B', 'C'].map((name, i) => ({
    type: 'Feature', properties: { name }, geometry: { type: 'Polygon', coordinates: [square(i, i + 1)] },
  })),
};
const cell = { kind: 'state', jurisdiction: 'A', disease: 'Mumps', t: '2026-01-03', cases: 7 };

it('counts measured weeks independently from cases and keeps a measured zero', async () => {
  const result = await prepareMap(outlines, [
    cell, cell, { ...cell, t: '2026-01-10', cases: 3 }, { ...cell, jurisdiction: 'B', cases: 0 },
    { ...cell, jurisdiction: 'C', cases: null }, { ...cell, disease: 'Other' }, { ...cell, kind: 'total' },
    { ...cell, jurisdiction: 'Elsewhere' }, { ...cell, jurisdiction: 'Elsewhere', t: '2026-01-10' },
  ], 'Mumps');
  expect(result).toMatchObject({
    engine: 'memory', cellCount: 3, total: 10, excluded: 1, unknown: 1,
    rows: [{ region: 'A', value: 10, cells: 2 }, { region: 'B', value: 0, cells: 1 }],
  });
  expect(result.layer.records.map(record => record.key)).toEqual(['A', 'B']);
  expect((await prepareMap(outlines, [cell], 'Other')).rows).toEqual([]);
});

it('revises the source on a measurement change and refuses ambiguous keys', async () => {
  const changed = { ...cell, cases: 3 };
  const first = await prepareMap(outlines, [cell], 'Mumps');
  expect((await prepareMap(outlines, [changed], 'Mumps')).revision).not.toBe(first.revision);
  await expect(prepareMap(outlines, [cell, changed], 'Mumps')).rejects.toThrow(/Conflicting counts/);
  const duplicate = { ...outlines, features: [...outlines.features, outlines.features[0]!] };
  await expect(prepareMap(duplicate, [cell], 'Mumps')).rejects.toThrow(/unique outline/);
});

it('places the label on the main island outside its hole and refuses degenerate boundaries', () => {
  const [x, y] = labelPoint({ type: 'MultiPolygon', coordinates: [[square(20, 21)], [square(0, 10), square(2, 8)]] });
  expect(x > 0 && x < 10 && y > 0 && y < 10).toBe(true);
  expect(x < 2 || x > 8 || y < 2 || y > 8).toBe(true);
  expect(() => labelPoint({ type: 'Polygon', coordinates: [square(0, 0)] })).toThrow(/reference dot/);
});

it('matches the public CDC snapshot, including outlines with no reported measurement', async () => {
  const { cells } = loadSnapshot();
  const geo: GeoFeatureCollection = JSON.parse(readFileSync(new URL('../data/geo/us-states.geo.json', import.meta.url), 'utf8'));
  const first = await prepareMap(geo, cells, 'Pertussis');
  expect(first).toMatchObject({ total: 11728, cellCount: 4386, unknown: 0, excluded: 6 });
  expect(first.rows[0]).toEqual({ region: 'Ohio', value: 1737, cells: 86 });
  expect(first.layer.records).toHaveLength(51);
  // An unordered map can put the second-highest count first.
  // The dashboard computes the answer and can verify it in either order.
  expect(first.rows[1]).toMatchObject({ region: 'Florida', value: 1708 });
  const regions = first.rows.map(row => row.region);
  for (const rows of [first.rows, [...first.rows].reverse()]) {
    const leader = mapLeader({ disease: 'Pertussis', position: 's1', readOnly: false, regions, rows });
    expect(leader).toEqual({ name: 'Ohio', count: 1737, displayed: 43, total: 51, tied: false });
  }
  const other = await prepareMap(geo, cells, 'Giardiasis');
  expect(other.unknown).toBe(7);
  expect(other.layer.records).toHaveLength(44);
});
