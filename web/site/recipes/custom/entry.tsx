import { Suspense, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DashboardContextProvider } from 'vizfootprint-ui/context';
import { connectScreen, useScreen, type Read } from '../useScreen.js';
import MeasuredWeek from './MeasuredWeek.js';
import { days, gallery, view, type Style } from './gallery.js';
import 'vizfootprint-ui/styles.css';
import '../style.css';
import './gallery.css';

function App() {
  const [connection] = useState(() => connectScreen('sample-sales', [view]));
  const [style, setStyle] = useState<Style>('area');
  const [rows, setRows] = useState(days);
  const [selected, select] = useState('Thu');
  const [attempt, setAttempt] = useState<{ picture: Read; shown?: number }>();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    observer.observe(box.current!);
    return () => { observer.disconnect(); connection.close(); };
  }, [connection]);
  const { read, missing } = useScreen(connection, rows, selected, width, style);
  const value = rows.find(day => day.label === selected)!.value;
  const active = attempt?.picture === read ? attempt : undefined;
  const busy = active && active.shown === undefined;
  const ready = read?.picture.marks.some(mark => mark.label === selected && mark.measure === value);
  function change(by: number) {
    setRows(previous => previous.map(day => day.label === selected ? { ...day, value: day.value + by } : day));
  }
  async function point() {
    if (!read || !ready || busy) return;
    setAttempt({ picture: read });
    box.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    await new Promise(requestAnimationFrame);
    setAttempt({ picture: read, shown: await read.point(selected).catch(() => 0) });
  }
  return <main className="custom">
    <header>VizFootprint<span>Chart recipes</span>
      {location.protocol !== 'file:' && <a href="../prices/">Candlesticks</a>}</header>
    <div className="headline"><h1>One week, six views</h1><span>Synthetic sales · USD thousands</span></div>
    <nav aria-label="Chart style">
      {(Object.keys(gallery) as Style[]).map(key =>
        <button key={key} data-style={key} aria-pressed={key === style} onClick={() => setStyle(key)}>{gallery[key].name}</button>)}
    </nav>
    <div className="workspace">
      <section className="card">
        <h2>{gallery[style].name} chart</h2>
        <div className="vzf plot" ref={box}>
          <DashboardContextProvider context={connection.context} expectedCharts={connection.expected} dataVersion="sample-sales">
            <Suspense fallback={<p>Loading chart…</p>}>
              {width >= 226 && <MeasuredWeek key={style} width={width} height={300} style={style}
                rows={rows} selected={selected} select={select} screen={connection.screen(view.viewId)}/>}
            </Suspense>
          </DashboardContextProvider>
          {width > 0 && width < 226 && <p role="status">Widen the chart to inspect the five days.</p>}
        </div>
        <p className="tip">{gallery[style].tip}</p>
      </section>
      <aside>
        <div className="row"><h2>Daily sales</h2><button id="reset" onClick={() => { setRows(days); select('Thu'); }}>Reset</button></div>
        <div className="day-list">{rows.map(d => <button key={d.label} aria-pressed={selected === d.label}
          onClick={() => select(d.label)} data-select={d.label}><i style={{ background: d.color }}/>{d.label} <b>${d.value}k</b></button>)}</div>
        <div className="row edit-day"><strong>Edit {selected}</strong><div className="stepper">
          <button id="decrease" disabled={value <= 20} onClick={() => change(-1)} aria-label="Decrease by $1,000">−</button>
          <button id="increase" disabled={value >= 65} onClick={() => change(1)} aria-label="Increase by $1,000">+</button>
        </div></div>
        <button id="point" disabled={!ready || busy} onClick={point}>Point to {selected}</button>
        <div id="screen-status" role="status" data-count={read?.picture.marks.length} data-pointed={active?.shown}>
          {missing ? 'Measurements unavailable' : busy ? 'Pointing…' : active?.shown === 1 ? 'Shown on chart · ' + selected :
            active ? 'The mark could not be shown.' : 'Switch views to follow the same day.'}
        </div>
      </aside>
    </div>
    <details className="context"><summary><strong>Screen context</strong><span>{read ? read.picture.marks.length + ' marks' : missing ? 'Unavailable' : 'Reading…'}</span></summary>
      <p>The renderer places each dot. The shared screen tool reads the mounted dots and points to one without changing selection. No model is called.</p>
      <pre tabIndex={0}>{read && JSON.stringify({ measurements: read.packet, description: read.structure }, null, 2)}</pre>
    </details>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App />);
