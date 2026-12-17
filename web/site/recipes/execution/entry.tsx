import { createRoot } from 'react-dom/client';
import { useEffect, useMemo, useState } from 'react';
import { useViewInteractions } from 'vizfootprint/ui';
import { createDashboardContext, DashboardContextProvider } from 'vizfootprint/ui/context';
import { VizDense } from 'vizfootprint/ui/dense';
import { createBrowserExecution } from 'vizfootprint/execution/browser';
import { History, useExampleView } from '../selections/History.js';
import { Inspector } from '../selections/Inspector.js';
import { prepare, series } from './series.js';
import 'vizfootprint/ui/styles.css';
import './style.css';

type Mode = 'auto' | 'inline' | 'sliced' | 'worker';
type Picture = Awaited<ReturnType<typeof prepare>> & { routes: string[] };

function Trace({ count }: { count: number }) {
  const [mode, setMode] = useState<Mode>('auto');
  const [paint, setPaint] = useState<'canvas' | 'offscreen'>('canvas');
  const [columns, setColumns] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [rows] = useState(() => series(count));
  const [context] = useState(() => createDashboardContext());
  const view = useExampleView('signal', rows);
  const { selected, onPick } = useViewInteractions(view, 'signal').byKey('id').multiple;
  const engine = useMemo(() => {
    const routes: string[] = [];
    const executor = createBrowserExecution({
      strategy: mode,
      onRoute: (place, job) => routes.push(job.kind + ' · ' + place),
    });
    return { executor, routes };
  }, [mode]);
  // Identical routes can describe different pictures. Retire the old marks and
  // pick index in the render that changes the controls, before effects run.
  const request = useMemo(() => ({ rows, engine, zoom, columns }), [rows, engine, zoom, columns]);
  const [completed, finish] = useState<{ request: typeof request; picture?: Picture; failure?: string }>();
  const current = completed?.request === request ? completed : undefined;
  const picture = current?.picture;
  useEffect(() => () => engine.executor.close(), [engine]);
  useEffect(() => {
    const { rows, engine, zoom, columns } = request;
    const { executor, routes } = engine;
    const controller = new AbortController();
    routes.length = 0;
    finish(undefined);
    prepare(rows, executor, zoom, columns, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) finish({ request, picture: { ...result, routes: routes.slice() } });
      })
      .catch((error) => {
        if (!controller.signal.aborted) finish({ request, failure: String(error) + '. Try Inline to run locally.' });
      });
    return () => controller.abort();
  }, [request]);

  function pickCenter() {
    if (!picture) return;
    const { index, plot } = picture;
    const hits = index.nearest({ x: plot.width / 2, y: plot.height / 2 });
    onPick?.(hits.map((i) => plot.points[i]!.id));
  }

  const plot = picture?.plot;
  const first = selected[0];
  return (
    <DashboardContextProvider session={view} context={context} dataVersion={1}>
      <section className="card">
        <div className="tools">
          <label>
            Compute{' '}
            <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
              <option value="auto">Auto</option>
              <option value="inline">Inline</option>
              <option value="sliced">Sliced</option>
              <option value="worker">Worker</option>
            </select>
          </label>
          <label>
            Draw{' '}
            <select value={paint} onChange={(e) => setPaint(e.target.value as typeof paint)}>
              <option value="canvas">Canvas</option>
              <option value="offscreen">OffscreenCanvas</option>
            </select>
          </label>
          <label>
            Sampling{' '}
            <select value={columns ? 'pixel' : 'budget'} onChange={(e) => setColumns(e.target.value === 'pixel')}>
              <option value="budget">Envelope · 600 marks</option>
              <option value="pixel">M4 · per column</option>
            </select>
          </label>
          <button aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
            {zoom ? 'Full range' : 'Zoom to spike'}
          </button>
          <button onClick={pickCenter} disabled={!plot}>
            Pick nearest to center
          </button>
        </div>
        <h2>
          Response time <small>ms · synthetic samples</small>
        </h2>
        <p>
          {columns
            ? 'Each plot column keeps its high and low. A gap starts a separate line.'
            : 'Each bucket keeps its high and low. The 600-mark target can group several columns.'}
        </p>
        <div className="vzf chart">
          {plot ? (
            <VizDense
              label="Response time in milliseconds"
              viewId="signal"
              renderer={paint}
              plot={plot}
              selected={selected}
              onPick={(ids, version) => {
                if (version === 1) onPick?.(ids);
              }}
            />
          ) : (
            <p role="status">{current?.failure || 'Preparing the chart…'}</p>
          )}
        </div>
        {picture && (
          <div className="readout" aria-live="polite">
            <span id="routes">{picture.routes.join(' / ')}</span>
            <span>{picture.elapsed.toFixed(1)} ms to prepare</span>
            <span id="counts">
              {picture.plot.summary.drawn} marks · {picture.plot.summary.gaps} missing
            </span>
          </div>
        )}
        <p id="selection" role="status">
          {first && plot
            ? plot.mark(first)
              ? first + ' selected · ' + plot.detail(first).length + ' samples in its bucket'
              : 'Selected sample outside the displayed marks'
            : 'Pick a mark or focus the plot and press Enter.'}
        </p>
        <History view={view} />
      </section>
      <Inspector context={context} />
    </DashboardContextProvider>
  );
}

function Lab() {
  const [count, change] = useState(100000);
  const [result, set] = useState('');
  async function checkBudget() {
    try {
      const { testWasmLimits } = await import('./wasm.js');
      set(await testWasmLimits());
    } catch (error) {
      set(String(error));
    }
  }
  return (
    <>
      <a href="../../">← VizFootprint demos</a>
      <h1>Chart execution lab</h1>
      <p>
        Compare where the chart is prepared and drawn. The timer includes the visible point index and excludes painting.
      </p>
      <label>
        Samples{' '}
        <select value={count} onChange={(e) => change(Number(e.target.value))}>
          <option value="10000">10,000</option>
          <option value="100000">100,000</option>
          <option value="150000">150,000</option>
        </select>
      </label>
      <Trace key={count} count={count} />
      <section className="limit">
        <h2>When DuckDB can’t start</h2>
        <p>
          Test a blocked worker URL with one local row. Change the fallback allowance by one byte and check which query
          runs.
        </p>
        <button onClick={checkBudget}>Test memory limits</button>
        <p role="status" id="limit">
          {result}
        </p>
      </section>
    </>
  );
}
createRoot(document.getElementById('root')!).render(<Lab />);
