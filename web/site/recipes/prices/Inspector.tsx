import { useState } from 'react';
import type { Candle } from 'vizfootprint-ui/candlestick';
import type { Read } from '../useScreen.js';
import { labels, periodRule, priceRule, week, type Guide } from './week.js';

interface Props {
  row?: Candle;
  guide: Guide;
  read?: Read;
  missing: boolean;
  select: (period: string | null) => void;
  change: (delta: number) => void;
  reset: () => void;
  reveal: () => void;
}

type Attempt = { read: Read; label: string; count?: number };
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });

export default function Inspector({ row, guide, read, missing, select, change, reset, reveal }: Props) {
  const [attempt, setAttempt] = useState<Attempt>();
  const current = attempt?.read === read ? attempt : undefined;
  const busy = current && current.count === undefined;
  const close = row?.close;
  const omitted = row && close === null;
  // Source values bound editing. Only an accepted measurement can enable a pointer.
  const measured = (name: string) => read?.picture.marks.find(mark => mark.label === name)?.measure;
  async function point(label: string) {
    if (!read || busy) return;
    setAttempt({ read, label });
    reveal();
    await new Promise(requestAnimationFrame);
    const count = await read.point(label).catch(() => 0);
    setAttempt({ read, label, count });
  }
  function target(id: string, name: string, label: string, unit = 'USD') {
    const value = measured(label);
    return <button key={id} data-point={id} disabled={value === undefined} aria-disabled={busy || value === undefined}
      aria-label={'Point to ' + label + (value === undefined ? '' : ', ' + value + ' ' + unit)}
      onClick={() => point(label)}>
      <span>{name}</span><b>{value === undefined ? '—' : unit === 'USD' ? money.format(value) : value}</b>
    </button>;
  }

  return <aside className="inspector" aria-label="Price inspector">
    <div className="row"><h2>Inspect a day</h2><button id="reset" onClick={reset}>Reset</button></div>
    <div className="row edit">
      <label htmlFor="period">Day</label>
      <select id="period" value={row?.period ?? ''} onChange={e => select(e.target.value || null)}>
        <option value="">None</option>
        {week.map(({ period }) => <option key={period}>{period}</option>)}
      </select>
      <div className="stepper" role="group" aria-label="Edit close">
        <button id="decrease" aria-label="Lower close by $1" disabled={close == null || row?.low == null || close <= row.low}
          onClick={() => change(-1)}>−</button>
        <button id="increase" aria-label="Raise close by $1" disabled={close == null || row?.high == null || close >= row.high}
          onClick={() => change(1)}>+</button>
      </div>
    </div>
    <p className="bounds">{omitted ? 'Restore Thursday’s close to edit it.' : !row ? 'Choose a day to edit its close.' :
      'Adjust the close by $1 within $' + row.low + '–$' + row.high + '.'}</p>
    <h3>Point to a price</h3>
    <div className="prices">
      {['Open', 'High', 'Low', 'Close'].map(name =>
        target(name.toLowerCase(), name, (row?.period ?? 'Day') + ' · ' + name.toLowerCase()))}
    </div>
    <h3>Point to a reference</h3>
    <div className="rules">
      {target(priceRule.viewId, labels[guide], labels[guide])}
      {target(periodRule.viewId, 'Period', periodRule.label, periodRule.unit)}
    </div>
    <div id="screen-status" role="status" data-count={read?.picture.marks.length} data-pointed={current?.count}>
      {missing ? 'Measurements unavailable. Reset to try again.' :
        busy ? 'Pointing to ' + current.label + '…' :
        current?.count === 0 ? 'The chart changed or the mark is hidden.' :
        current?.count ? 'Shown on chart · ' + current.label :
        omitted ? 'No candle for this day.' : 'Select a value to see it on the chart.'}
    </div>
  </aside>;
}
