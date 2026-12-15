import { useEffect, useState } from 'react';
import type { GeoFeatureCollection } from 'vizfootprint-ui';
import { examples, exampleFor, type Example } from './catalog.js';
import { LiveGuide } from './LiveGuide.js';
import { EngineExample } from './EngineExample.js';
import { Explorer } from './Explorer.js';
import { openMap, type MapSession } from './session.js';
import type { MapSeries } from './periods.js';
import './maps.css';

export type MapSource = {
  geo: GeoFeatureCollection;
  diseases: readonly string[];
  weeks: readonly string[];
  load: (disease: string) => Promise<MapSeries>;
};

function initialExample() {
  return exampleFor(new URL(location.href).searchParams.get('example'));
}

export function MapLab({ source, offline = false }: { source: MapSource; offline?: boolean }) {
  const [example, guide] = useState(initialExample);
  const [disease, choose] = useState(source.diseases.includes('Pertussis') ? 'Pertussis' : source.diseases[0] ?? '');
  function visit(item: Example) {
    guide(item);
    if (offline) return;
    const url = new URL(location.href);
    url.searchParams.set('example', item.id);
    history.replaceState(history.state, '', url);
  }
  return <main className="vzf map-lab">
    <header className="map-head">
      <span className="map-brand"><span>viz<b>footprint</b></span> / Map examples</span>
      {!offline && <a href="./">CDC dashboard ↗</a>}
    </header>
    <div className="map-heading">
      <div>
        <p>CDC · Provisional weekly reports</p>
        <h1>Cases by reporting area</h1>
      </div>
      <label>Disease
        <select aria-label="Disease" value={disease} onChange={event => choose(event.target.value)}>
          {source.diseases.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
    </div>
    <nav aria-label="Map examples">{examples.map(item =>
      <button key={item.id} data-example={item.id} aria-pressed={example === item}
        onClick={() => visit(item)}>{item.name}</button>)}
    </nav>
    <Dashboard example={example} source={source} disease={disease} key={disease} />
    <footer>
      <a href="https://data.cdc.gov/NNDSS/NNDSS-Weekly-Data/x9gk-5huc">CDC NNDSS</a> · {source.weeks.length} weeks
      ending {source.weeks[0]} through {source.weeks.at(-1)}. Totals include reported weeks only.
      Changing disease starts a new history. The map uses Albers coordinates with Alaska and Hawaii insets.
    </footer>
  </main>;
}

// Guidance changes leave the view mounted. A different data source gets fresh history and context.
function Dashboard({ source, disease, example }: { source: MapSource; disease: string; example: Example }) {
  const [session, show] = useState<MapSession>();
  const [problem, warn] = useState('');
  useEffect(() => {
    let closed = false;
    let current: MapSession | undefined;
    async function load() {
      const prepared = await source.load(disease);
      if (closed) return;
      if (!prepared.overall.rows.length) throw Error('No mapped area has a reported count for this disease.');
      const opened = await openMap(prepared, disease);
      if (closed) return opened.close();
      current = opened;
      show(opened);
    }
    void Promise.resolve().then(() => closed ? undefined : load()).catch(error => {
      if (!closed) warn(error instanceof Error ? error.message : 'Could not load the map.');
    });
    return () => { closed = true; current?.close(); };
  }, [source, disease]);
  if (problem) return <p role="alert">{problem}</p>;
  if (!session) return <p role="status">Preparing the map…</p>;
  return <>
    <LiveGuide example={example} session={session} />
    {example.id === 'engine' && <EngineExample />}
    <Explorer session={session} geo={source.geo} example={example} />
  </>;
}
