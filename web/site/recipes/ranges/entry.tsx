import { lazy, Suspense, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DashboardContextProvider } from 'vizfootprint-ui/context';
import { useMeasuredPlot } from '../useMeasuredPlot.js';
import { ScreenReadout } from '../ScreenReadout.js';
import type { RangeStyle } from './plot.js';
import { endpoints, initial, styles, view } from './series.js';
import 'vizfootprint-ui/styles.css';
import '../style.css';
import './ranges.css';

const MeasuredRange = lazy(() => import('./MeasuredRange.js'));

function App() {
  const [style, setStyle] = useState<RangeStyle>('columns');
  const [data, setData] = useState(initial);
  const [selected, select] = useState('Wed · low');
  const [omit, setOmit] = useState(false);
  const rows = useMemo(() => omit ? data.map(d => d.period === 'Thu' ? { ...d, high: null } : d) : data, [omit, data]);
  const points = endpoints(rows);
  const current = points.find(p => p.name === selected);
  const { box, width, connection, read, ready, missing, active, busy, point } =
    useMeasuredPlot(view, rows, style, selected, current?.price);

  function edit(by: number) {
    if (!current) return;
    const { period, bound, min, max } = current;
    setData(all => all.map(d => d.period !== period ? d :
      { ...d, [bound]: Math.max(min, Math.min(max, d[bound] + by)) }));
  }
  function reset() {
    setData(initial);
    select('Wed · low');
    setOmit(false);
  }

  return <main className="ranges">
    <header>VizFootprint<span>Chart recipes</span>
      {location.protocol !== 'file:' && <a href="https://footprintjs.github.io/vizfootprint/demos/">All demos</a>}</header>
    <div className="headline"><h1>Between the low and high</h1><span>Synthetic prices · USD</span></div>
    <nav aria-label="Range chart">
      {(Object.keys(styles) as RangeStyle[]).map(key =>
        <button key={key} data-style={key} onClick={() => setStyle(key)} aria-pressed={style === key}>{styles[key]}</button>)}
    </nav>
    <div className="workspace">
      <section className="card">
        <div className="row">
          <h2>Daily range</h2>
          <div className="legend"><span><i className="low"/>Low</span><span><i className="high"/>High</span></div>
        </div>
        <div className="vzf plot" ref={box}>
          <DashboardContextProvider context={connection.context} expectedCharts={connection.expected} dataVersion={view.viewId}>
            <Suspense fallback={<p>Loading ranges…</p>}>
              {width >= 226 && <MeasuredRange key={style} {...{ style, rows, width, selected, select }}
                screen={connection.screen(view.viewId)}/>}
            </Suspense>
          </DashboardContextProvider>
          {width > 0 && width < 226 && <p role="status">Widen the chart to see both endpoints.</p>}
        </div>
        <div className="tip">
          <label><input type="checkbox" id="missing" checked={omit} onChange={e => setOmit(e.target.checked)}/> Hide Thursday’s high</label>
          <p role="status">{omit ? 'One day omitted. Thursday needs both prices to show a range.' :
            'Pick a dot to follow the same low or high across views. Only observed prices can be pointed to.'}</p>
        </div>
      </section>
      <aside>
        <div className="row"><h2>Inspect a price</h2><button id="reset" onClick={reset}>Reset</button></div>
        <label htmlFor="endpoint">Day and endpoint</label>
        <select id="endpoint" value={selected} onChange={e => select(e.target.value)}>
          {!current && <option value={selected} disabled>{selected} · unavailable</option>}
          {points.map(p => <option key={p.name} value={p.name}>{p.name} · ${p.price}</option>)}
        </select>
        <div className="row adjust">
          <b>{current ? '$' + current.price : '—'}</b>
          <div className="stepper">
            <button id="decrease" onClick={() => edit(-1)} disabled={!current || current.price <= current.min} aria-label="Decrease by one dollar">−</button>
            <button id="increase" onClick={() => edit(1)} disabled={!current || current.price >= current.max} aria-label="Increase by one dollar">+</button>
          </div>
        </div>
        <button id="point" disabled={!ready || busy} onClick={point}>Point to {selected}</button>
        <div id="screen-status" role="status" data-count={read?.picture.marks.length} data-pointed={active?.shown}>
          {!current ? 'Restore Thursday or choose a visible price.' : missing ? 'Measurements unavailable' : busy ? 'Pointing…' :
            active?.shown === 1 ? 'Shown on chart · ' + selected : active ? 'The price could not be shown.' :
              'The pointer keeps your selection.'}
        </div>
      </aside>
    </div>
    <ScreenReadout read={read} missing={missing}/>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App />);
