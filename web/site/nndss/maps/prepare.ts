import { countRegions, memoryRegionAdapter, type ResolvedEngine } from 'vizfootprint/data';
import { contentName } from 'vizfootprint/def';
import type { GeoFeatureCollection, GeoGeometry } from 'vizfootprint-ui';
import type { SpatialPoint } from 'vizfootprint-ui/geo';
import type { NndssCellRow } from '../../../src/cells.js';
import { labelPoint } from './labels.js';

export type WeeklyCell = Pick<NndssCellRow, 'kind' | 'disease' | 'jurisdiction' | 'cases' | 't'>;

/** value sums reported cases. cells counts distinct reporting weeks with a measurement, including zero. */
export type MapRow = { region: string; value: number; cells: number };
type Dot = { key: string; geometry: { type: 'Point'; coordinates: SpatialPoint } };
export type PreparedMap = {
  rows: MapRow[];
  layer: { id: 'dots'; field: 'region'; complete: true; records: Dot[] };
  excluded: number; // Reporting areas without a matching outline.
  unknown: number; // Outlines without any measured week.
  total: number;
  cellCount: number;
  revision: string;
  engine: ResolvedEngine;
};

/** Work only with the dashboard's existing CDC snapshot and preprojected boundaries. */
export async function prepareMap(
  geo: GeoFeatureCollection, cells: readonly WeeklyCell[], disease: string,
): Promise<PreparedMap> {
  const outlines = new Map<string, GeoGeometry>();
  for (const feature of geo.features) {
    const name = feature.properties?.name;
    if (typeof name !== 'string' || !name.trim() || outlines.has(name)) {
      throw new Error('Each reporting area needs a unique outline name.');
    }
    outlines.set(name, feature.geometry);
  }

  const excluded = new Set<string>();
  const weeks = new Map<string, number | null>();
  const measured: { id: string; region: string; cases: number }[] = [];
  const sums = new Map<string, number>();
  for (const { kind, disease: label, jurisdiction: region, cases, t } of cells) {
    if (kind !== 'state' || label !== disease) continue;
    if (!outlines.has(region)) {
      excluded.add(region);
      continue;
    }
    const id = JSON.stringify([region, t]);
    if (weeks.has(id)) {
      if (weeks.get(id) !== cases) throw new Error('Conflicting counts for the same reporting area and week.');
      continue;
    }
    weeks.set(id, cases);
    if (cases === null) continue;
    measured.push({ id, region, cases });
    sums.set(region, (sums.get(region) ?? 0) + cases);
  }

  const revision = contentName('data', { disease, measured });
  const query = {
    source: { id: 'nndss-measured-weeks', version: revision },
    selectionRef: disease, key: 'id', field: 'region',
  };
  const counts = await countRegions(query, {
    stats: { rowCountEstimate: measured.length },
    adapters: { memory: memoryRegionAdapter(query, () => measured) },
  });
  const rows = counts.data.map(({ region, value }) => ({ region, value: sums.get(region)!, cells: value }));
  rows.sort((a, b) => b.value - a.value || a.region.localeCompare(b.region, 'en'));
  const records: Dot[] = rows.map(({ region }) => ({
    key: region, geometry: { type: 'Point', coordinates: labelPoint(outlines.get(region)!) },
  }));
  return {
    rows, layer: { id: 'dots', field: 'region', complete: true, records },
    excluded: excluded.size, unknown: outlines.size - rows.length,
    total: rows.reduce((sum, row) => sum + row.value, 0),
    cellCount: counts.total, revision, engine: counts.engine,
  };
}
