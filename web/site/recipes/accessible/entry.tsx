import { useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DashboardContextProvider } from 'vizfootprint-ui/context';
import { ChartAccess, createChartAccess } from 'vizfootprint-ui/accessibility';
import { Headline, IconArray } from 'vizfootprint-ui/infographic';
import { connectScreen, useScreen } from '../useScreen.js';
import 'vizfootprint-ui/styles.css';
import './station.css';

const morning = [
  { time: '7 am', bikes: 13, rides: 22, yesterday: 18 },
  { time: '8 am', bikes: 6, rides: 35, yesterday: 35 },
  { time: '9 am', bikes: 0, rides: 47, yesterday: 51 },
  { time: '10 am', bikes: null, rides: 53, yesterday: 60 },
];
const bikes = { viewId: 'rack', title: 'Bikes available', field: 'bikes', unit: 'bikes' };
const rides = { viewId: 'departures', title: 'Rides started today', field: 'rides', unit: 'rides' };

function connectStation() {
  const connection = connectScreen('harbor-park', [bikes, rides]);
  // Each chart supplies the exact same mounted mark to its table and the local assistant.
  const access = ({ viewId, unit }: typeof bikes) => createChartAccess(connection.context, {
    viewId, unit, screen: connection.screen(viewId),
  });
  return { connection, rack: access(bikes), departures: access(rides) };
}

function App() {
  const [{ connection, rack, departures }] = useState(connectStation);
  const [hour, setHour] = useState(morning[0]!);
  const [selected, select] = useState<string | number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([size]) => { if (size) setWidth(Math.floor(size.contentRect.width)); });
    observer.observe(plot.current!);
    return () => { observer.disconnect(); connection.close(); };
  }, [connection]);
  const { read, missing } = useScreen(connection, morning, selected?.toString() ?? null, width, hour.time);

  return <main>
    <header>VizFootprint <span>Chart recipes</span>
      {location.protocol !== 'file:' && <a href="https://footprintjs.github.io/vizfootprint/demos/">All demos</a>}
    </header>
    <p className="source">Synthetic station readings</p>
    <h1>Harbor Park bike share</h1>
    <p className="intro">Compare an empty rack at 9 am with an offline counter at 10 am.</p>
    <fieldset>
      <legend>Station time</legend>
      {morning.map(row => <label key={row.time}>
        <input type="radio" name="time" checked={row === hour} onChange={() => { setHour(row); select(null); }}/>
        {row.time}
      </label>)}
    </fieldset>
    <p className="hint">Choose a figure with a click, Enter or Space. Open its data table to see your selection.</p>

    <DashboardContextProvider context={connection.context} expectedCharts={connection.expected} dataVersion="harbor-park">
      <div className="figures" ref={plot}>
        <div className="rack">
          <div className="figure">
            <IconArray id={bikes.viewId} label={bikes.title} field={bikes.field} unit={bikes.unit}
              value={hour.bikes} total={20} icons={10} screen={rack.screen}
              recordKey={'rack-' + hour.time} selectedKey={selected} onSelect={select}
              callout="One square represents two bikes."/>
          </div>
          <ChartAccess access={rack} announce/>
        </div>
        <div className="departures">
          <div className="figure">
            <Headline id={rides.viewId} label={rides.title} field={rides.field} unit={rides.unit}
              value={hour.rides} screen={departures.screen}
              recordKey={'rides-' + hour.time} selectedKey={selected} onSelect={select}
              comparison={{ label: 'yesterday', value: hour.yesterday, unit: rides.unit }}
              callout="Both days include rides up to the selected hour."/>
          </div>
          <ChartAccess access={departures} announce/>
        </div>
      </div>
    </DashboardContextProvider>

    <details className="context">
      <summary>Assistant’s screen context <span>{read ? read.picture.marks.length + ' marks' :
        missing ? 'Unavailable' : 'Reading…'}</span></summary>
      <p>Each figure contributes one measurement. When either reading is missing, the combined update is withheld.
        Everything stays in this browser. No model is called.</p>
      {read && <pre tabIndex={0}>{JSON.stringify({ measurements: read.packet, descriptions: read.structure }, null, 2)}</pre>}
    </details>
  </main>;
}

createRoot(document.getElementById('root')!).render(<App/>);
