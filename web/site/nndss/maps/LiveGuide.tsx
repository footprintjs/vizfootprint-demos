import { useSyncExternalStore } from 'react';
import { selfSelectedSet, useSessionView, useViewInteractions } from 'vizfootprint-ui';
import type { Example } from './catalog.js';
import { usePeriod, type MapSession } from './session.js';

const fmt = new Intl.NumberFormat('en-US');

/** Show the result of the visitor's own gesture. Instructions alone never change a selection. */
export function LiveGuide({ example, session }: { example: Example; session: MapSession }) {
  const { view, context, observations } = session;
  const { period, data } = usePeriod(session);
  const state = useSessionView(view);
  const map = useViewInteractions(view, 'Map');
  const comparison = useViewInteractions(view, 'Comparison');
  const selected = new Set(selfSelectedSet(map.selection).values);
  const kept = observations.filter(comparison.keep);
  const screen = useSyncExternalStore(context.subscribe, context.read);
  const visible = screen.charts.find(chart => chart.viewId === 'Map')?.marks;
  const measured = data.rows.filter(row => selected.has(row.region));
  const cases = measured.reduce((sum, row) => sum + row.value, 0);
  const total = measured.length === selected.size
    ? fmt.format(cases) + ' cases'
    : (selected.size - measured.length) + ' without a measurement';
  const result = {
    replay: selected.size ? selected.size + ' selected · ' + total : 'Pick one reporting area',
    period: period + ' · ' + (data.cellCount ? fmt.format(data.total) + ' cases' : 'No measurements'),
    groups: kept.length + ' areas in comparison',
    counts: fmt.format(data.cellCount) + ' weekly counts · ' + data.rows.length + ' areas',
    picks: selected.size ? selected.size + ' selected · ' + total : 'No selection',
    layers: state.layouts?.layers?.dots === 'off' ? 'Outlines only' : 'Outlines + reference dots',
    zoom: (visible ?? '…') + ' outlines in view · ' + kept.length + ' areas compared',
    filter: kept.length + ' of ' + data.rows.length + ' in comparison',
    engine: 'Actual count engine · ' + data.engine,
  };
  return <p className="map-instruction" aria-live="polite">
    <span>{example.hint}</span><b>{result[example.id]}</b>
  </p>;
}
