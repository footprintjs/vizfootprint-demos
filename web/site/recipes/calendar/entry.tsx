import { useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { buildDashboard } from 'vizfootprint/def';
import { createSessionView, sessionSource, useSessionView, useViewInteractions } from 'vizfootprint/ui';
import { VizLine } from 'vizfootprint/ui/line';
import 'vizfootprint/ui/styles.css';
import './style.css';

const minutesByTeam = {
  North: [14, 15, 13, 16, 17, 15, 11, 9, 12, 10, 9, 10, 8, 6, 8, 7, 5],
  South: [6, 7, 5, 8, 9, 7, 8, 11, 15, 14, 13, 16, 14, 11, 10, 12, 9],
};
const rows = Object.entries(minutesByTeam).flatMap(([team, values]) =>
  values.map((minutes, i) => ({ day: '2026-03-' + String(i + 1).padStart(2, '0'), minutes, team })));
const dashboard = buildDashboard({
  meta: { title: 'Daily desk waits' },
  defaultTable: 'waits',
  data: { waits: { rows, columns: { day: { type: 'date' }, minutes: { type: 'number' }, team: { type: 'string' } } } },
  actors: { trend: { actor: 'user' } },
  encodings: [{ viewId: 'trend', chartKind: 'line', channels: ['x', 'y', 'color'],
    initial: { x: 'day', y: 'minutes', color: 'team' } }],
});
const session = dashboard.createSession({ as: 'user' });
const view = createSessionView(sessionSource(session), { as: 'user' });
const ink = (team?: string) => team === 'North' ? '#006e68' : '#974795';
// Leave space for the words of the window even when they wrap on a narrow phone.
const domain = { y: [0, 24] } as const;

function Calendar() {
  const plot = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([box]) => setWidth(Math.floor(box!.contentRect.width)));
    observer.observe(plot.current!);
    return () => observer.disconnect();
  }, []);

  const state = useSessionView(view);
  const trend = state.views.find(item => item.viewId === 'trend');
  const { chart, own, clear } = useViewInteractions(view, 'trend');
  const selection = own?.kind === 'point' ? String(own.value) + ' team'
    : own?.kind === 'interval' && Array.isArray(own.value) ? own.value.join(' – ') : 'None';

  return <main>
    <header>
      <p className="eyebrow">Service desk · 1–17 March 2026</p>
      <h1>Daily wait times</h1>
      <p>Which team had the longer wait on 9 March? Zoom in around the crossover and choose a team in the legend.</p>
    </header>
    <section aria-label="Wait time by team">
      <div className="vzf" ref={plot}>
        {width > 0 && <VizLine {...chart} data={rows} x="day" y="minutes" seriesField="team" selectSeries
          colorOf={ink} domain={domain} width={width} height={320} xLabel="Day" yLabel="Wait (min)"
          window={trend?.window} windowNote={trend?.windowNote}
          onWindow={next => view.navigate('trend', { ...next })} />}
      </div>
      <div className="readout">
        <dl aria-live="polite">
          <div><dt>Selection</dt><dd>{selection}</dd></div>
          <div><dt>View</dt><dd>{trend?.window?.x ? 'Zoomed' : 'Full range'}</dd></div>
          <div><dt>Recorded steps</dt><dd>{state.commits.length}</dd></div>
        </dl>
        <button disabled={!own} onClick={() => void clear()}>Clear selection</button>
      </div>
    </section>
    <div className="guide">
      <p><strong>Zoom the dates</strong>Pinch or scroll with Ctrl or ⌘. Focus the plot and press + or −. Pan with Shift and drag, or use the arrow keys. Press 0 to reset.</p>
      <p><strong>Pick a series or range</strong>Click a team name or use Enter or Space to toggle it. Drag across the plot to select dates instead. Zoom keeps the current selection.</p>
    </div>
    <footer>Example data · 34 simulated readings · One daily wait per team</footer>
  </main>;
}

const root = createRoot(document.getElementById('root')!);
void view.refresh().then(() => root.render(<Calendar />));
