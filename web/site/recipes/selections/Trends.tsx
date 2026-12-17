import { useState } from 'react';
import { createGeometryIndex, createTimeIndex } from 'vizfootprint/interaction';
import { createDashboardContext, DashboardContextProvider } from 'vizfootprint/ui/context';
import { XYPlot } from 'vizfootprint/ui/compose';
import { VizLine } from 'vizfootprint/ui/line';
import { useViewInteractions } from 'vizfootprint/ui';
import { History, useExampleView } from './History.js';
import { Inspector } from './Inspector.js';

const rows = [35, 47, 40, 68, 62, 43, 32, 55, 60].map((estimate, minute) => ({
  id: 'm' + minute,
  minute,
  estimate,
  low: estimate - 8,
  high: estimate + 6,
}));
const start = Date.UTC(2026, 11, 17, 10);
const time = createTimeIndex(rows.map((d) => start + d.minute * 60000));
const targets = createGeometryIndex(
  rows.slice(1).map((d, i) => ({
    kind: 'segment',
    from: { x: rows[i]!.minute, y: rows[i]!.estimate },
    to: { x: d.minute, y: d.estimate },
  })),
);
const trace = rows.map((row) => ({
  date: new Date(start + row.minute * 60000).toISOString(),
  value: row.minute === 4 ? 0 : row.estimate,
}));
export default function Trends() {
  const [context] = useState(() => createDashboardContext());
  const [minute, move] = useState(2.5);
  const [log, scale] = useState(true);
  const [wide, widen] = useState(false);
  const view = useExampleView('limits', rows);
  const single = useViewInteractions(view, 'limits').byKey('id').single;
  const key = single.selectedKey;
  const data = rows.map((d) => (wide && d.minute === 3 ? { ...d, high: 92 } : d));
  const hit = targets.hit({ x: minute, y: 54 });
  return (
    <DashboardContextProvider session={view} context={context}>
      <div className="rail">
        <label>
          Minute{' '}
          <input type="range" min={0} max={8} step={0.5} value={minute} onChange={(e) => move(+e.target.value)} />{' '}
          {minute}
        </label>
        <button onClick={() => widen(!wide)}>{wide ? 'Restore band' : 'Widen band'}</button>
        <button onClick={() => scale(!log)}>{log ? 'Use linear scale' : 'Use log scale'}</button>
      </div>
      <p id="query">
        Nearest times ·{' '}
        {time
          .nearest(start + minute * 60000)
          .map((i) => '10:0' + i)
          .join(' and ')}{' '}
        UTC. {hit.length ? 'The line meets 54 ms here.' : 'No point on the line at 54 ms here.'}
      </p>
      <div className="panels trends">
        <section className="vzf">
          <h2>Expected range · ms</h2>
          <XYPlot
            id="limits"
            title="Expected latency"
            data={data}
            keyField="id"
            x="minute"
            y="estimate"
            unit="ms"
            ribbon={{ low: 'low', high: 'high', label: '95% interval' }}
            domain={{ x: [0, 8], y: [0, 100] }}
            guide={{ value: 60, label: 'Target' }}
            width={490}
            height={290}
            {...single}
          />
          <p>{key ? 'Selected ' + key : 'Choose a point in the band.'}</p>
        </section>
        <section className="vzf">
          <h2>Observed · {log ? 'log' : 'linear'} scale</h2>
          <VizLine
            viewId="actual"
            width={490}
            height={290}
            data={trace}
            domain={{ transform: { y: log ? 'log' : 'linear' } }}
            dots="ends"
            yLabel="Latency (ms)"
            xLabel="Time (UTC)"
          />
          <p>At 10:04 the observation was zero. The logarithmic plot must leave a gap.</p>
        </section>
      </div>
      <div className="rail footer">
        <span>Replay selections on the current data</span>
        <History view={view} />
      </div>
      <Inspector context={context} />
    </DashboardContextProvider>
  );
}
