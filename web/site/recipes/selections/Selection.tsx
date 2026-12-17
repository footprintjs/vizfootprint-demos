import { useLayoutEffect, useRef, useState } from 'react';
import { History } from './History.js';
import { createPointIndex, type PointSearchStrategy } from 'vizfootprint/interaction';
import {
  VizBar,
  VizScatter,
  useSessionView,
  useViewInteractions,
  type PickMode,
  type SessionView,
} from 'vizfootprint/ui';
import { createDashboardContext, DashboardContextProvider } from 'vizfootprint/ui/context';
import { points, readings } from './model.js';
import { Inspector } from './Inspector.js';

const modes = {
  nearest: 'Choose a dot to pick its five nearest samples, including ties. Drag to filter by load.',
  radius: 'Drag outward from a center. Tap a dot for a 45-unit radius.',
  box: 'Drag between opposite corners. With the keyboard, pin the first corner with Space and finish with Enter.',
  lasso: 'Draw around a group. With the keyboard, use Space to set vertices and Enter to close.',
};

export function Selection({ view }: { view: SessionView }) {
  const [strategy, index] = useState<PointSearchStrategy>('auto');
  const [mode, change] = useState<PickMode>('nearest');
  const [context] = useState(() => createDashboardContext({ includeHover: false }));
  const [width, set] = useState(540);
  const area = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const watch = new ResizeObserver(([item]) => set(Math.max(250, Math.floor(item!.contentRect.width))));
    watch.observe(area.current!);
    return () => watch.disconnect();
  }, []);
  const state = useSessionView(view);
  const source = useViewInteractions(view, 'latency', {
    nearby: {
      createIndex: createPointIndex,
      strategy,
      field: 'id',
      mode,
      k: 5,
      maxDistance: mode === 'radius' ? 45 : 150,
    },
  });
  const target = useViewInteractions(view, 'change');
  const kept = readings.filter(target.keep);
  const bars = ['West', 'East', 'North', 'South'].flatMap((category) => {
    const rows = kept.filter((r) => r.site === category);
    if (!rows.length) return [];
    return [
      { category, count: Math.round(rows.reduce((n, r) => n + r.change, 0) / rows.length), rowCount: rows.length },
    ];
  });
  const position = state.commits.findIndex((c) => c.id === state.cursor) + 1;
  const current = state.commits[position - 1];
  return (
    <DashboardContextProvider session={view} context={context} dataVersion="samples-v1">
      <div className="rail">
        <div className="modes" role="group" aria-label="Selection mode">
          {(Object.keys(modes) as PickMode[]).map((key) => (
            <button key={key} aria-pressed={mode === key} onClick={() => change(key)}>
              {key}
            </button>
          ))}
        </div>
        <label className="search">
          Search{' '}
          <select value={strategy} onChange={(e) => index(e.target.value as PointSearchStrategy)}>
            <option value="auto">Automatic</option>
            <option value="scan">Scan</option>
            <option value="grid">Grid</option>
            <option value="kd-tree">k-d tree</option>
          </select>
        </label>
        <History view={view} />
      </div>
      <p className="instruction">{modes[mode]}</p>
      <div className="panels">
        <section className="vzf">
          <h2>Load and latency</h2>
          <div ref={area}>
            <VizScatter
              {...source.chart}
              width={width}
              height={326}
              data={points}
              xLabel="Load (%)"
              yLabel="Latency (ms)"
              domain={{ x: [0, 100], y: [0, 100] }}
              legend={false}
            />
          </div>
          <p className="hint">
            Tab to the plot. Use the arrows to move and Enter to select. Escape cancels a draft.
          </p>
        </section>
        <section className="vzf">
          <h2>Distance from target</h2>
          <p>Mean latency minus 50 ms, rounded by site</p>
          <VizBar
            viewId="change"
            selection={target.selection}
            width={310}
            height={224}
            data={bars}
            field="site"
            measure={{ field: 'change', label: 'Difference', unit: 'ms' }}
          />
          <div className="rail">
            <strong aria-live="polite">
              {kept.length} of {readings.length} samples
            </strong>
            <button onClick={() => source.clear('Clear samples')} disabled={!source.own}>
              Clear
            </button>
          </div>
          <p className="samples">
            {source.own ? kept.map((r) => r.id).join(' · ') || 'No samples in range' : 'All four sites'}
          </p>
        </section>
      </div>
      <div className="last">{current?.intent ?? (current ? 'Load interval' : 'No selection recorded yet')}</div>
      <Inspector context={context} />
    </DashboardContextProvider>
  );
}
