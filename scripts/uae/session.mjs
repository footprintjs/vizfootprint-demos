import { buildDashboard, contentName } from 'vizfootprint/def';
import { countRegions, memoryRegionAdapter } from 'vizfootprint/data';
import { createSessionView, pointEmission, sessionSource } from 'vizfootprint-ui';
import { createRecordLinks } from 'vizfootprint-ui/compose';
import { createDashboardContext } from 'vizfootprint-ui/context';
import { geo } from 'uae-data/geo/boundaries.mjs';
import { records } from 'uae-data/geo/records.mjs';
import { unspecified } from 'uae-data/geo/selection.mjs';
import { fields, graduates, years } from 'uae-data/graduates.mjs';
import { labelPoint } from 'area-label';

function open(rows, key, views, links = []) {
  const actors = Object.fromEntries(views.map(id => [id, { actor: 'user' }]));
  const dashboard = buildDashboard({
    meta: { title: 'UAE education' }, data: { source: { rows, key } },
    defaultTable: 'source', actors, links, linkDefault: 'none',
  });
  const view = createSessionView(sessionSource(dashboard.createSession()), { as: 'user' });
  const context = createDashboardContext({ includeHover: false });
  const dataVersion = contentName('data', { key, rows });
  return { view, context, dataVersion, close() { view.dispose(); void dashboard.close(); } };
}

async function directory() {
  const query = {
    key: 'id', field: 'area', selectionRef: 'all',
    source: { id: 'uae-public-directory', version: 'oct-2026' },
  };
  const counts = await countRegions(query, {
    stats: { rowCountEstimate: records.length },
    adapters: { memory: memoryRegionAdapter(query, () => records.map((r, i) => ({
      id: String(i), area: r.area === unspecified ? null : r.area,
    }))) },
  });
  const layer = {
    id: 'emirates', field: 'region', complete: true,
    records: geo.features.map(feature => ({
      key: feature.properties.name, geometry: { type: 'Point', coordinates: labelPoint(feature.geometry) },
    })),
  };
  const names = new Set(layer.records.map(row => row.key));
  if (names.size !== counts.data.length || counts.data.some(row => !names.has(row.region))) {
    throw Error('Map and directory disagree');
  }
  return { counts, layer, ...open(counts.data, 'region', ['regions']) };
}

export async function openExplorer() {
  const rows = years.flatMap(year => fields.map(({ id, short }) => ({
    id: id + year, title: short, year, total: graduates(year, id).total,
  })));
  const trend = open(rows, 'id', ['period', 'groups', 'details', 'annual'], [
    { source: 'period', kind: 'point', target: 'groups', response: 'filter' },
    { source: 'period', kind: 'point', target: 'details', response: 'filter' },
    { source: 'groups', kind: 'interval', target: 'details', response: 'filter' },
  ]);
  const links = createRecordLinks();
  let map;
  const close = () => { links.dispose(); trend.close(); map?.close(); };
  try {
    map = await directory();
    await Promise.all([trend.view.refresh(), map.view.refresh()]);
    const opening = await map.view.emit('regions', pointEmission('region', null), 'Open full map');
    if (!opening.ok) throw Error(opening.sentence);
    const initial = await trend.view.emit('period', pointEmission('year', years[0]));
    if (!initial.ok) throw Error(initial.sentence);
    return { trend: { ...trend, rows, links }, map, close };
  } catch (error) { close(); throw error; }
}
