import { useState } from 'react';
import { money, startingRows, type Recipe } from './model.js';
import type { Read } from './screen.js';

type Row = typeof startingRows[number];
interface Props {
  row?: Row;
  recipe: Recipe;
  reveal: () => void;
  read?: Read;
  missing: boolean;
  select: (month: string | null) => void;
  change: (amount: number) => void;
  reset: () => void;
}

function Pointer({ read, label, reveal }: { read?: Read; label?: string; reveal: () => void }) {
  const [attempt, setAttempt] = useState<{ value: Read; count?: number }>();
  const current = attempt?.value === read ? attempt : undefined;
  const busy = current && current.count === undefined;
  async function show() {
    if (!read || !label || busy) return;
    setAttempt({ value: read });
    // Reveal only for this explicit click. A scroll during playback cancels the gesture.
    reveal();
    await new Promise(requestAnimationFrame);
    const count = await read.point(label).catch(() => 0);
    setAttempt({ value: read, count });
  }
  const n = current?.count;
  return <>
    <button id="point" type="button" onClick={show} disabled={!label || !read || busy}>
      <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 2l5 15 2.2-6.4L17 8z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" fill="none"/></svg>
      {busy ? 'Pointing…' : 'Show on chart'}
    </button>
    <div id="screen-status" role="status" data-count={read?.picture.marks.length} data-pointed={n}>
      {n === 0 ? 'Could not verify every mark. Please try again.' : n ? 'Shown on ' + n + (n === 1 ? ' mark.' : ' marks.') :
        busy ? 'Showing the selected month…' : !label ? 'Choose a month to point.' : 'Uses the chart’s live measurements.'}
    </div>
  </>;
}

export function Inspector({ row, recipe, reveal, read, select, change, reset, missing }: Props) {
  const hits = read?.picture.marks.filter(mark => mark.label === row?.label);
  const other = hits?.find(mark => read?.picture.charts.find(c => c.chart === mark.chart)?.title !== 'Sales');
  const title = { trend: '3-month average', compare: 'Prior year', variance: 'Sales minus goal' }[recipe];
  return <aside aria-label="Selected month">
    <div className="row"><h2>Inspect a month</h2><button id="reset" onClick={reset}>Reset</button></div>
    <label className="label" htmlFor="month">Month</label>
    <select id="month" value={row?.id ?? ''} onChange={event => select(event.target.value || null)}>
      <option value="">Choose a month</option>
      {startingRows.map(({ id, label }) => <option value={id} key={id}>{label}</option>)}
    </select>
    <div className="row adjust">
      <div><span className="label">Sales</span><b data-value="actual">{row ? money(row.actual) : '—'}</b></div>
      <div className="stepper">
        <button id="decrease" aria-label="Subtract $3,000" disabled={!row || row.actual < 3} onClick={() => change(-3)}>−</button>
        <button id="increase" aria-label="Add $3,000" disabled={!row || row.actual >= 300} onClick={() => change(3)}>+</button>
      </div>
    </div>
    <div className="row metric"><span>{title}</span><b>{other ? money(other.measure) : '—'}</b></div>
    {recipe === 'variance' && row && <div className="row metric"><span>Goal</span><b>{money(row.goal)}</b></div>}
    <Pointer read={read} reveal={reveal} label={row?.label}/>
    {missing && <p role="alert">Measurements unavailable. Select another month to refresh.</p>}
  </aside>;
}
