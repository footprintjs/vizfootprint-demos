import { useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { VizScatter, type NearbyPickById } from 'vizfootprint/ui/scatter';
import { createPointIndex } from 'vizfootprint/interaction';
import { clauseFromWire, clauseMatcher } from 'vizfootprint/data';
import 'vizfootprint/ui/styles.css';
import './style.css';

// Two distinct trips, R08 and R09, share one dot.
const readings: [number, number][] = [
  [1, 8], [2, 10], [2.4, 16], [2.8, 12], [3, 23], [3.5, 17], [3.9, 13],
  [4, 18], [4, 18], [4.5, 21], [5, 26], [5.4, 18], [5.6, 23], [6.2, 28],
  [6.8, 34], [7, 24], [7.2, 29], [7.8, 36], [8.1, 27], [8.5, 32], [8.8, 45],
  [9.4, 33], [9.5, 37], [10.1, 41], [10.3, 35], [10.7, 46], [11, 39], [11.6, 49],
];
const trips = readings.map(([miles, fare], i) => ({ miles, fare, id: 'R' + String(i + 1).padStart(2, '0') }));
const byId = new Map(trips.map(trip => [trip.id, trip]));
type Result = { mode: 'Nearby' | 'In the box'; ids: readonly string[] };

function Trips() {
  const plot = useRef<HTMLDivElement>(null);
  const pick = useRef<NearbyPickById | null>(null);
  const [width, resize] = useState(0);
  const [result, show] = useState<Result | null>(null);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize(Math.floor(entry!.contentRect.width)));
    observer.observe(plot.current!);
    return () => observer.disconnect();
  }, []);
  // A new aspect ratio changes screen distances. A box already picked in data units stays valid.
  useLayoutEffect(() => show(old => old?.mode === 'Nearby' ? null : old), [width]);

  const rows = result ? result.ids.map(id => byId.get(id)!) : trips;
  const picked = new Set(result?.ids);
  const data = trips.map(trip => ({
    id: trip.id, rowIds: [trip.id], x: trip.miles, y: trip.fare,
    category: !result ? 'Trip' : picked.has(trip.id) ? 'Picked' : 'Other',
  }));
  return <main>
    <p className="eyebrow">Scatter plot · {trips.length} synthetic rides</p>
    <h1>Which trips look alike?</h1>
    <p>Tap a dot to see the nearest four trips within 100 pixels, plus ties. The tapped trip counts.
      Drag a box to see every trip inside.</p>
    <div className="layout">
      <div className="vzf" ref={plot}>
        {width > 0 && <VizScatter width={width} height={400} ariaLabel="Fare by trip distance"
          data={data} xField="miles" yField="fare" xLabel="Distance (mi)" yLabel="Fare ($)"
          domain={{ x: [0, 12], y: [0, 55] }} brushAxis="xy" legend={false}
          colorOf={group => group === 'Picked' ? '#5127bd' : group === 'Other' ? '#b8b4c5' : '#4561ac'}
          nearby={{
            createIndex: createPointIndex, k: 4, maxDistance: 100,
            bind: command => { pick.current = command; },
            onPick: ({ rowIds }) => show(rowIds ? { mode: 'Nearby', ids: rowIds } : null),
          }}
          onEmit={({ encoding, rawValue }) => {
            if (encoding.kind !== 'cell' || rawValue === null) return show(null);
            const box = clauseFromWire('cell', 'trips', rawValue, encoding.fields);
            show(box ? { mode: 'In the box', ids: trips.filter(clauseMatcher(box)).map(row => row.id) } : null);
          }}
        />}
      </div>
      <section aria-label="Trip details">
        <header>
          <h2 aria-live="polite">{result?.mode ?? 'All trips'} · {rows.length}</h2>
          <button disabled={!result} onClick={() => show(null)}>Clear</button>
        </header>
        <p>Choose a trip ID to find its neighbors.</p>
        <div className="scroll">
          <table aria-label="Trips">
            <thead><tr><th>Trip ID</th><th>Miles</th><th>Fare</th></tr></thead>
            <tbody>{rows.map(trip => <tr key={trip.id}>
              <td><button onClick={() => pick.current?.(trip.id)}>{trip.id}</button></td>
              <td>{trip.miles.toFixed(1)}</td><td>${trip.fare}</td>
            </tr>)}</tbody>
          </table>
          {rows.length === 0 && <p>No trips inside. Try a wider box.</p>}
        </div>
      </section>
    </div>
    <footer>
      <p>Nearby means close on this chart. Resizing can change the order. Trips R08 and R09 overlap exactly.</p>
      <a href="https://footprintjs.github.io/vizfootprint/neighbors/">Compare search algorithms →</a>
    </footer>
  </main>;
}

createRoot(document.getElementById('root')!).render(<Trips />);
