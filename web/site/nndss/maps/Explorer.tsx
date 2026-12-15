import { useState } from 'react';
import {
  TimeTravelBar, clickEmission, selfSelectedSet, toggleInSetEmission, useSessionView, useTimeTravel,
  useViewInteractions, type DescribeOutcome, type GeoFeatureCollection,
} from 'vizfootprint-ui';
import { DashboardContextProvider, useChartDescription } from 'vizfootprint-ui/context';
import { executeSpatialFilter, spatialKeySelection, type SpatialRequest } from 'vizfootprint-ui/geo';
import { AreaMap } from './AreaMap.js';
import { ContextChange } from './ContextChange.js';
import type { Example } from './catalog.js';
import { Groups } from './Groups.js';
import { PeriodControls } from './PeriodControls.js';
import { usePeriod, type MapSession } from './session.js';

const charts = ['Map', 'Comparison'];
const distribution = [...charts, 'distribution'];
const annual = [...charts, 'annual'];
const fmt = new Intl.NumberFormat('en-US');
type Props = { session: MapSession; geo: GeoFeatureCollection; example: Example };

export function Explorer({ session, geo, example }: Props) {
  const { view, context, series } = session;
  const expected = example.id === 'period' ? annual : example.id === 'groups' ? distribution : charts;
  const state = useSessionView(view);
  const time = useTimeTravel(view);
  return <DashboardContextProvider context={context} cursor={state.cursor}
      dataVersion={series.overall.revision} expectedCharts={expected}>
    {(example.id === 'period' || example.id === 'replay') && <PeriodControls session={session} replay={example.id === 'replay'} />}
    <Charts session={session} geo={geo} example={example} />
    <section className="map-panel map-history">
      <h2>Replay the map</h2>
      <TimeTravelBar {...time} showBookmark={false} />
    </section>
    <ContextChange context={context} />
  </DashboardContextProvider>;
}

function Charts({ session, geo, example }: Props) {
  const { view, disease, observations, links } = session;
  const { data, period } = usePeriod(session);
  const bins = useViewInteractions(view, 'distribution');
  const { rows, layer } = data;
  const map = useViewInteractions(view, 'Map');
  const area = useViewInteractions(view, 'area');
  const ranking = useViewInteractions(view, 'Comparison');
  const state = useSessionView(view);
  const dots = state.layouts?.layers?.dots !== 'off';
  const [failure, warn] = useState({ at: state.cursor, text: '' });
  const tell = (reply: DescribeOutcome) => warn({ at: state.cursor, text: reply.ok ? '' : reply.sentence });
  const selected = selfSelectedSet(map.selection);
  const picked = new Set(selected.values.map(String));
  const subset = observations.filter(ranking.keep);
  const kept = new Set(subset.map(row => row.region));
  const count = subset.reduce((sum, row) => sum + row.value, 0);
  const maximum = rows[0]?.value ?? 0;
  const weekly = subset.reduce((sum, row) => sum + row.cells, 0);

  useChartDescription(() => ({
    viewId: 'Comparison', kind: 'bar', title: disease + ' cases in the comparison', marks: subset.length,
    channels: { x: { label: 'Cases', domain: [0, maximum] }, y: { field: 'region' } },
    selection: ranking.selection, details: { period, total: count, reportedWeeksAcrossAreas: weekly },
  }));

  async function apply(request: SpatialRequest) {
    try {
      const { result } = await executeSpatialFilter(request, {
        stats: { rowCountEstimate: layer.records.length },
        adapters: { memory: { filter: filter => spatialKeySelection(filter, layer) } },
      });
      if (state.cursor !== view.getState().cursor) return;
      if (!result.ok) return tell({ ok: false, sentence: result.reason === 'no-matches'
        ? 'No reference dots matched. The comparison is unchanged.' : result.reason });
      tell(await area.onEmit(result.emission, 'Filter to ' + result.count + ' reference dots'));
    } catch { tell({ ok: false, sentence: 'The area filter could not be applied.' }); }
  }

  return <div className="map-panels">
    <section className="map-panel">
      <div className="map-top">
        <h2>Reporting areas · {period}</h2>
        <button onClick={() => view.setLayoutNote({ scope: 'layers', prop: 'dots', value: dots ? 'off' : 'on',
          words: dots ? 'Hide reference dots' : 'Show reference dots' }, { as: 'user', at: state }).then(tell)}>
          {dots ? 'Hide dots' : 'Show dots'}</button>
        <button disabled={!picked.size} onClick={() => map.clear().then(tell)}>Clear picks</button>
      </div>
      <p data-picked="">{picked.size ? [...picked].join(' · ') : 'Pick a state or Shift-click to compare several.'}</p>
      <AreaMap {...{ geo, session, kept, picked, dots, apply }} />
      <p className="map-note">{dots ? 'Each dot represents a reporting area. Draw around the dots to filter the list.' :
        'Show dots to draw a filter. The current comparison stays in place.'} Distances use map units.</p>
      {failure.at === state.cursor && failure.text && <p role="alert">{failure.text}</p>}
    </section>
    <aside className="map-panel">
      <div className="map-top"><h2>Comparison</h2>
        {bins.own?.value != null && <button onClick={() => bins.clear().then(tell)}>Clear bin</button>}
        <button disabled={!area.own || area.own.value === null} onClick={() => area.clear().then(tell)}>Clear filter</button>
      </div>
      {example.id === 'groups' && <Groups session={session} tell={tell} />}
      <div className="map-tally"><strong id="total">{rows.length ? fmt.format(count) : '—'}</strong>
        <span>cases in <b id="areas">{subset.length}</b> of {rows.length} areas</span>
      </div>
      <div id="ranked" role="group" aria-label="Areas ranked by reported cases">
        {subset.map(row => <button key={row.id}
          ref={example.id === 'groups' ? links.bind('Comparison', row.id) : undefined} aria-pressed={picked.has(row.region)}
          onClick={event => map.onEmit((event.shiftKey ? toggleInSetEmission : clickEmission)('region', row.region, selected)).then(tell)}>
          <span>{row.region}</span><small>{row.cells} wk</small><b>{fmt.format(row.value)}</b>
          <i style={{ width: (maximum ? 100 * row.value / maximum : 0) + '%' }} />
        </button>)}
      </div>
      <p className="map-note">{fmt.format(weekly)} weekly counts · {data.engine === 'memory' ? 'In memory' : data.engine}<br />
        {data.excluded} areas without an outline · {data.unknown} without a value</p>
    </aside>
  </div>;
}
