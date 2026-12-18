// Browser fixture for history-mixed.mjs. Both charts follow one live selection fold.
import { useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { buildDashboard } from 'vizfootprint/def';
import {
  createSessionView, pointEmission, sessionSource, TimeTravelBar, useSessionView,
  useTimeTravel, useViewInteractions, VizBar,
} from 'vizfootprint/ui';
import { historyActions, timeTravelModel, timeTravelOf } from 'vizfootprint/ui/history';
import { DashboardContextProvider } from 'vizfootprint/ui/context';
import { bindChartContext } from 'vizfootprint/ui/binding';
import { mount } from '../web/site/recipes/binding/d3';
import { connectScreen } from '../web/site/recipes/screenConnection';

const rows = [
  { id: 1, period: 'today', region: 'East', orders: 19 },
  { id: 2, period: 'today', region: 'West', orders: 34 },
  { id: 3, period: 'yesterday', region: 'North', orders: 42 },
];
const dashboard = buildDashboard({
  meta: { title: 'Orders' }, data: { sales: { rows, key: 'id' } }, defaultTable: 'sales',
  actors: { period: { actor: 'user' }, native: { actor: 'user' }, d3: { actor: 'user' } },
  linkDefault: 'crossfilter',
});
const session = dashboard.createSession();
const source = createSessionView(sessionSource(session), { as: 'user' });
const screen = connectScreen('orders', ['native', 'd3'].map(viewId =>
  ({ viewId, title: viewId, field: 'region', unit: 'orders' })));

// Only the transient host refusal is injected. Successful moves use the real session.
const requests = [];
let deny = false;
const view = {
  ...source,
  async seek(id) {
    requests.push(id);
    if (!deny) return source.seek(id);
    deny = false;
    return { ok: false, sentence: 'Retry this move' };
  },
};
const actions = historyActions(view);
let pending;
function run(action) {
  pending = action.then(result => {
    document.querySelector('output').textContent = result.ok ? '' : result.sentence;
  });
}

function D3Chart() {
  const host = useRef(null);
  const chart = useRef(null);
  const { keep, select } = useViewInteractions(view, 'd3');
  useLayoutEffect(() => {
    const bars = rows.filter(keep).map(row => ({ name: row.region, value: row.orders }));
    if (chart.current) chart.current.update(bars);
    else chart.current = mount(host.current, adapter => bindChartContext(screen.context,
      { viewId: 'd3', adapter, marks: screen.screen }), bars);
  });
  useLayoutEffect(() => () => {
    chart.current.dispose();
    chart.current = null;
  }, []);
  return <section ref={host} onClick={event => {
    const region = event.target.dataset.region;
    if (region) run(select('region', region));
  }} />;
}

function Dashboard() {
  const state = useSessionView(view);
  const native = useViewInteractions(view, 'native');
  const standard = useTimeTravel(view);
  const custom = timeTravelOf(state);
  useLayoutEffect(() => screen.invalidate());
  return <DashboardContextProvider context={screen.context} expectedCharts={screen.expected}
    cursor={state.cursor} dataVersion="sample">
    <TimeTravelBar {...standard} onSeek={id => run(standard.onSeek(id))}
      onReturnToNow={() => run(standard.onReturnToNow())} showBookmark={false} />
    <nav>{custom.explore.bars.map(bar => <button key={bar.id} data-id={bar.id}
      aria-current={bar.cursor ? 'step' : undefined} onClick={() => run(actions.onSeek(bar.id))}>
      {bar.label}
    </button>)}</nav>
    <section><VizBar viewId="native" field="region" width={490} height={300}
      data={rows.filter(native.keep).map(row => ({ category: row.region, count: row.orders }))}
      selection={native.selection} onEmit={e => run(native.onEmit(e))} markScreen={screen.screen('native')} /></section>
    <D3Chart />
  </DashboardContextProvider>;
}

const root = createRoot(document.querySelector('main'));
const draw = () => flushSync(() => root.render(<Dashboard />));
window.mixed = {
  async start() {
    await view.refresh();
    const seed = await view.emit('period', pointEmission('period', 'today'));
    if (!seed.ok) throw Error(seed.sentence);
    draw();
  },
  refuseNext() { deny = true; },
  draw,
  seek(id) { run(actions.onSeek(id)); },
  async read() {
    await pending;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const state = view.getState();
    const { explore } = timeTravelModel(state);
    const turn = await screen.receive();
    if (!turn) throw Error('Missing measurements at step ' + state.cursor);
    const { picture, structure } = turn;
    return {
      commits: state.commits.map(c => [c.id, c.parent, c.viewId]),
      path: explore.bars.map(bar => bar.id), cursor: state.cursor, offLane: explore.coverage.offLane,
      published: structure.cursor, requests,
      measures: Object.fromEntries(picture.charts.map(c => [c.title,
        picture.marks.filter(m => m.chart === c.chart).map(m => [m.label, m.measure])])),
    };
  },
  async close() {
    root.unmount();
    screen.close();
    view.dispose();
    await dashboard.close();
  },
};
