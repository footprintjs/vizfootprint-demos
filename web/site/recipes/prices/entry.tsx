import { lazy, Suspense, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DashboardContextProvider } from 'vizfootprint-ui/context';
import { useScreen } from '../useScreen.js';
import { connectWeek, labels, week, type Guide } from './week.js';
import Inspector from './Inspector.js';
import 'vizfootprint-ui/styles.css';
import '../style.css';
import './prices.css';

const PriceChart = lazy(() => import('./PriceChart.js'));

function App() {
  const [connection] = useState(connectWeek);
  const [prices, setPrices] = useState(week);
  const [selected, select] = useState<string | null>('Fri');
  const [omit, setOmit] = useState(false);
  const [guide, setGuide] = useState<Guide>('mean');
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const height = width < 480 ? 276 : 350;
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([size]) => { if (size) setWidth(Math.floor(size.contentRect.width)); });
    observer.observe(box.current!);
    return () => { observer.disconnect(); connection.close(); };
  }, [connection]);

  const data = useMemo(() => omit ? prices.map(row =>
    row.period === 'Thu' ? { ...row, close: null } : row) : prices, [prices, omit]);
  const { read, missing } = useScreen(connection, data, selected, width, guide);
  const row = data.find(d => d.period === selected);
  const packet = read?.packet;
  function change(delta: number) {
    if (row?.close == null) return;
    setPrices(previous => previous.map(d => {
      const close = d.close + delta;
      return d.period === selected && close >= d.low && close <= d.high ? { ...d, close } : d;
    }));
  }
  function reset() {
    setPrices(week);
    setOmit(false);
    select('Fri');
    setGuide('mean');
  }

  return <main className="week">
    <header>VizFootprint<span>Chart recipes</span>
      {location.protocol !== 'file:' && <a href="https://footprintjs.github.io/vizfootprint/demos/">All demos</a>}
    </header>
    <div className="headline"><h1>Five days of prices</h1><span>Synthetic data · USD</span></div>
    <div className="workspace">
      <section className="card" aria-label="Price chart">
        <div className="row chart-head">
          <h2>Candlesticks</h2>
          <label>Guide <select id="guide" value={guide} onChange={e => setGuide(e.target.value as Guide)}>
            {Object.entries(labels).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select></label>
        </div>
        <div className="legend">
          <span><i className="up"/>Rose</span>
          <span><i className="down"/>Fell</span>
          <span><i className="flat"/>Unchanged</span>
        </div>
        <div className="vzf plot" data-theme="light" ref={box} style={{ minHeight: height }}>
          <DashboardContextProvider context={connection.context} expectedCharts={connection.expected} dataVersion="sample-week">
            <Suspense fallback={<p role="status">Loading price chart…</p>}>
              {width > 0 && <PriceChart data={data} width={width} height={height} guide={guide}
                selected={selected} onSelect={select} screen={connection.screen} />}
            </Suspense>
          </DashboardContextProvider>
        </div>
        <div className="tip">
          <p>Select a candle to inspect its prices. The body joins open and close.
            The wick reaches the day’s high and low. Friday is period 5.</p>
          <label><input id="missing" type="checkbox" checked={omit} onChange={e => setOmit(e.target.checked)} />
            Omit Thursday’s close</label>
          {omit && <p role="status">Thursday stays empty. The mean and median use the four known closes.</p>}
        </div>
      </section>
      <Inspector {...{ read, missing, row, guide, select, change, reset }}
        reveal={() => box.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })} />
    </div>
    <details className="context">
      <summary><strong>Screen context</strong>
        <span>{packet ? read.picture.marks.length + ' marks · ' + (packet.kind === 'full' ? 'Full read' :
          packet.changes.length + ' changed') : missing ? 'Read unavailable' : 'Reading…'}</span>
      </summary>
      <p>Every complete day contributes four prices. Both guides are measured separately.
        Change Friday’s close by $1 to see which measurements change. This example runs locally without a model.</p>
      <pre tabIndex={0}>{read && JSON.stringify({ measurements: packet, descriptions: read.structure }, null, 2)}</pre>
    </details>
  </main>;
}

createRoot(document.getElementById('root')!).render(<App />);
