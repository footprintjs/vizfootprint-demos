import { useMemo } from 'react';
import type { DeskProjection } from 'vizfootprint-studio/desk';
import type { Booted } from './bootDashboard.js';
import ChartIntent from '../intent/ChartIntent.js';
import { chartInputs } from './chartInputs.js';

export default function CdcChartIdeas({ desk, cells, geo }: {
  desk: DeskProjection; cells: Booted['rows']['cells']; geo: Booted['geo'];
}) {
  const { selections, links, cleared, cursor } = desk.state;
  const input = useMemo(() => {
    const mapped = new Set(geo.features.map(f => String(f.properties?.['name'] ?? '')));
    return chartInputs(cells, mapped, desk.selFor('map'));
  }, [cells, geo, selections, links, cleared]);
  if ('error' in input) return <p role="status">{input.error}</p>;
  const { disease, series, categories, missing } = input;
  const scope = categories.length === 1 ? categories[0]!.category : categories.length + ' reporting areas';
  const total = series.reduce((sum, week) => sum + week.value, 0);
  const scopeNote = series.length
    ? total.toLocaleString('en-US') + ' reported cases across ' + series.length + (series.length === 1 ? ' week.' : ' weeks.')
    : 'No weekly counts for these filters. Clear a selection to try again.';
  const omitted = missing ? ' Excludes ' + missing.toLocaleString('en-US') +
    (missing === 1 ? ' entry' : ' entries') + ' without a published count.' : '';
  return <div className="cdc-intent">
    <ChartIntent title={disease + ' · ' + scope} period="week" revision={cursor ?? 'start'}
      note={scopeNote + ' Provisional CDC counts for mapped areas in your selection, including reported zeros.' + omitted}
      measure="Reported cases" categoryLabel="Reporting areas" series={series} categories={categories} />
  </div>;
}
