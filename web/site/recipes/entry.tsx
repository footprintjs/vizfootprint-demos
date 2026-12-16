import { memo, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DashboardContextProvider } from 'vizfootprint-ui/context';
import { recipes, startingRows, type Recipe } from './model.js';
import { connect } from './screen.js';
import { useScreen } from './useScreen.js';
import { Inspector } from './Inspector.js';
import type { Guide, RecipeProps } from './contract.js';
import 'vizfootprint-ui/styles.css';
import './style.css';

const Chart = memo(function Chart({ recipe, ...props }: RecipeProps & { recipe: Recipe; guide: Guide }) {
  const Component = recipes[recipe].Chart;
  return <Suspense fallback={<p role="status">Loading chart…</p>}><Component {...props} /></Suspense>;
});

type Rows = typeof startingRows;
interface Props {
  recipe: Recipe;
  rows: Rows;
  select: (month: string | null) => void;
  selected: string | null;
  change: (amount: number) => void;
  reset: () => void;
}

function Example({ recipe, rows, selected, select, change, reset }: Props) {
  const [connection] = useState(() => connect(recipe));
  const [guide, setGuide] = useState<Guide>('off');
  const [threshold, setThreshold] = useState<0 | 5>(0);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([size]) => { if (size) setWidth(Math.floor(size.contentRect.width)); });
    observer.observe(box.current!);
    return () => { observer.disconnect(); connection.close(); };
  }, [connection]);

  const item = recipes[recipe];
  const { read, missing } = useScreen(connection, rows, selected, width);
  const packet = read?.packet;
  const height = width < 460 && recipe !== 'variance' ? 276 : 360;
  const row = rows.find(r => r.id === selected);
  return <>
    <div className="workspace">
      <section className="card">
        <div className="row chart-head"><h2>{item.title}</h2>
          {recipe === 'variance' ? <label>Line <select id="threshold" value={threshold}
            onChange={event => setThreshold(event.target.value === '5' ? 5 : 0)}>
            <option value="0">Goal</option><option value="5">+$5k</option>
          </select></label> : <label>Guide <select id="guide" value={guide}
            onChange={event => setGuide(event.target.value as Guide)}>
            <option value="off">None</option><option value="mean">Mean</option><option value="median">Median</option>
          </select></label>}
        </div>
        <div className="legend">{item.legend.map(([label, color, shape]) =>
          <span key={label}><i className={shape} style={{ color }} />{label}</span>)}</div>
        <div className="plot vzf" data-theme="light" ref={box} style={{ minHeight: height }}>
          <DashboardContextProvider context={connection.context} expectedCharts={connection.expected} dataVersion="example-year">
            {width > 0 && <Chart recipe={recipe} guide={guide} threshold={threshold} rows={rows} selected={selected} onSelect={select}
              width={width} height={height} screen={connection.screen} />}
          </DashboardContextProvider>
        </div>
        <p className="tip">{item.tip}</p>
      </section>
      <Inspector recipe={recipe} row={row} read={read} missing={missing} select={select} change={change}
        reveal={() => box.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })}
        reset={() => { setGuide('off'); setThreshold(0); reset(); }} />
    </div>
    <details className="context">
      <summary><strong>Screen context</strong>
        <span>{packet ? read.picture.marks.length + ' marks · ' + (packet.kind === 'full' ? 'Full read' :
          packet.changes.length + ' changed') : missing ? 'Read unavailable' : 'Reading…'}</span>
      </summary>
      <p>The local receiver accepts chart descriptions and measured values together. A new chart starts a fresh read.
        Change sales by $3k to see the update. No model or network request is needed.</p>
      <pre tabIndex={0}>{read && JSON.stringify({ measurements: packet, descriptions: read.structure }, null, 2)}</pre>
    </details>
  </>;
}

function App() {
  const [recipe, pick] = useState<Recipe>('trend');
  const [rows, setRows] = useState(startingRows);
  const [selected, select] = useState<string | null>('Sep');
  function change(amount: number) {
    setRows(old => old.map(row => row.id === selected ? { ...row, actual: row.actual + amount } : row));
  }
  return <main>
    <header><svg width="27" height="27" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="1" y="11" width="5" height="11" rx="1.5"/><rect x="9" y="5" width="5" height="17" rx="1.5"/>
      <rect x="17" y="9" width="5" height="13" rx="1.5"/><circle cx="19.5" cy="3" r="2.5" fill="#e45b29"/>
    </svg>VizFootprint<span>{location.protocol === 'file:' ? 'Chart recipes' : <a href="https://footprintjs.github.io/vizfootprint/demos/">All demos</a>}</span></header>
    <div className="headline"><h1>Sales explorer</h1><span>Sample data · USD thousands</span></div>
    <nav aria-label="Chart recipes">{(Object.keys(recipes) as Recipe[]).map(key =>
      <button key={key} data-recipe={key} aria-pressed={recipe === key} onClick={() => pick(key)}>{recipes[key].name}</button>)}</nav>
    <Example key={recipe} {...{ recipe, selected, rows, change, select }}
      reset={() => { select('Sep'); setRows(startingRows); }} />
  </main>;
}
createRoot(document.getElementById('root')!).render(<App />);
