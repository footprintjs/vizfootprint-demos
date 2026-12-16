import { Suspense, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DashboardContextProvider } from 'vizfootprint-ui/context';
import { useMeasuredPlot } from '../useMeasuredPlot.js';
import { ScreenReadout } from '../ScreenReadout.js';
import MeasuredWeek from './MeasuredWeek.js';
import { days, gallery, view, type Style } from './gallery.js';
import 'vizfootprint-ui/styles.css';
import '../style.css';
import './gallery.css';

function App() {
  const [style, setStyle] = useState<Style>('area');
  const [rows, setRows] = useState(days);
  const [selected, select] = useState('Thu');
  const value = rows.find(day => day.label === selected)!.value;
  const { box, width, connection, read, ready, missing, active, busy, point } =
    useMeasuredPlot(view, rows, style, selected, value);
  function change(by: number) {
    setRows(previous => previous.map(day => day.label === selected ? { ...day, value: day.value + by } : day));
  }
  return <main className="custom">
    <header>VizFootprint<span>Chart recipes</span>
      {location.protocol !== 'file:' && <a href="https://footprintjs.github.io/vizfootprint/demos/">All demos</a>}</header>
    <div className="headline"><h1>One week, eight views</h1><span>Synthetic sales · USD thousands</span></div>
    <nav aria-label="Chart style">
      {(Object.keys(gallery) as Style[]).map(key =>
        <button key={key} data-style={key} aria-pressed={key === style} onClick={() => setStyle(key)}>{gallery[key].name}</button>)}
    </nav>
    <div className="workspace">
      <section className="card">
        <h2>{gallery[style].name} chart</h2>
        <div className="vzf plot" ref={box}>
          <DashboardContextProvider context={connection.context} expectedCharts={connection.expected} dataVersion={view.viewId}>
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
    <ScreenReadout read={read} missing={missing}/>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App />);
