import { useMemo, useState } from 'react';
import { createLiveTable } from 'vizfootprint/live';
import { prepareDenseData, VizDense, type DenseRenderer, type DenseSampling } from 'vizfootprint/ui/dense';
import { createDashboardContext, DashboardContextProvider } from 'vizfootprint/ui/context';
import { useViewInteractions } from 'vizfootprint/ui';
import { History, useExampleView } from './History.js';
import { Inspector } from './Inspector.js';

function createFeed() {
  const rows = Array.from({ length: 12000 }, (_, x) => ({
    id: 'm' + x,
    x,
    y:
      x >= 7500 && x <= 7950
        ? null
        : 45 + 18 * Math.sin(x / 600) + 3 * Math.sin(x * 1.4) + (x % 4000 === 1090 ? 35 : 0),
  }));
  return createLiveTable({ rows, maxRows: 13000, maxPending: 8 });
}
export default function Feed() {
  const [feed] = useState(createFeed);
  const [context] = useState(() => createDashboardContext());
  const [status, set] = useState(feed.status());
  const [renderer, backend] = useState<DenseRenderer>('auto');
  const [zoom, zoomIn] = useState(false);
  const [sampling, sample] = useState<DenseSampling>('bucket-envelope');
  const snap = feed.read();
  const view = useExampleView('signal', snap.rows);
  const { selected, onPick } = useViewInteractions(view, 'signal').byKey('id').multiple;
  const data = useMemo(() => prepareDenseData(snap), [snap]);
  const plot = data.plot({
    kind: 'line', width: 920, height: 230, sampling, budget: 600,
    ...(zoom ? { xRange: [4200, 5400] as const } : {}),
  });
  function deliver() {
    const version = status.missing ?? status.version + 2;
    set(
      feed.push({
        version,
        changes: [{ op: 'put', row: { id: 'm4800', x: 4800, y: version % 4 === 2 ? 110 : 32 } }],
      }),
    );
  }
  return (
    <DashboardContextProvider session={view} context={context} dataVersion={status.version}>
      <div className="rail">
        <label>
          Renderer{' '}
          <select value={renderer} onChange={(e) => backend(e.target.value as DenseRenderer)}>
            {['auto', 'svg', 'canvas', 'webgl'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Sampling{' '}
          <select
            value={sampling}
            onChange={(e) => {
              sample(e.target.value as DenseSampling);
            }}
          >
            <option value="minmax">Min / max</option>
            <option value="bucket-envelope">Bucket envelope</option>
            <option value="m4-pixel">M4 per column</option>
            <option value="lttb">LTTB</option>
            <option value="none">All samples</option>
          </select>
        </label>
        <button aria-pressed={zoom} onClick={() => zoomIn(!zoom)}>
          {zoom ? 'Show full series' : 'Zoom to update'}
        </button>
        <button onClick={deliver}>{status.missing ? 'Deliver missing update' : 'Send later update first'}</button>
      </div>
      <p aria-live="polite" id="feed">
        Version {status.version} · {status.pending} pending ·{' '}
        {status.missing ? 'Waiting for version ' + status.missing : 'Up to date'}
      </p>
      <section className="vzf">
        <h2>Latency in milliseconds</h2>
        <p>
          {plot.summary.drawn.toLocaleString()} vertices from {plot.summary.input.toLocaleString()} samples ·{' '}
          {zoom ? 'Samples 4,200–5,400' : 'Full series'} · {plot.summary.gaps.toLocaleString()} missing
          {plot.summary.gaps > 0 && ' · The gap separates two runs.'}
        </p>
        {sampling === 'bucket-envelope' && <p className="method">The envelope keeps each bucket’s first, lowest, highest and last samples in time order.</p>}
        {sampling === 'm4-pixel' && <p className="method">M4 keeps first, low, high and last values in each occupied plot column, separately across gaps.</p>}
        <VizDense
          viewId="signal"
          live={status}
          plot={plot}
          renderer={renderer}
          selected={selected}
          label="Latency in milliseconds"
          onPick={(ids, v) => {
            if (v === snap.version && feed.select(snap, ids).ok) onPick?.(ids);
          }}
        />
        <p role="status">
          {selected[0]
            ? plot.mark(selected[0])
              ? selected.length +
                ' selected. The first, ' +
                selected[0] +
                ', represents ' +
                plot.detail(selected[0]).length +
                ' source samples.'
              : 'The selected key is outside the displayed sample.'
            : 'Pick a displayed sample to inspect its source bucket.'}
        </p>
      </section>
      <div className="rail footer">
        <span>Replay selections on the current data</span>
        <History view={view} />
      </div>
      <Inspector context={context} />
    </DashboardContextProvider>
  );
}
