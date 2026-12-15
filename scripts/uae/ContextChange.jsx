import { useEffect, useRef, useState } from 'react';

const names = {
  regions: 'Map', listings: 'Emirate list', annual: 'Yearly totals',
  groups: 'Graduate ranges', details: 'Field list',
};

/** Each sheet retains only its own most recent committed chart descriptions. */
export function ContextChange({ context }) {
  const previous = useRef();
  const [summary, show] = useState('Preparing charts…');
  function read() {
    const update = context.forTurn(previous.current);
    previous.current = context.read();
    if (update.kind === 'full' && update.omittedCharts) return show('Some charts are unavailable');
    const full = update.kind === 'full';
    const charts = full ? update.charts : update.changed.map(item => item.chart);
    const labels = charts.map(chart => names[chart.viewId] ?? chart.viewId);
    show(labels.length ? (full ? 'Full view · ' : 'Updated · ') + labels.join(' + ') : 'No change');
  }
  useEffect(() => {
    let frame;
    function refresh() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    }
    const stop = context.subscribe(refresh);
    refresh();
    return () => { stop(); cancelAnimationFrame(frame); };
  }, [context]);
  return <details className="context">
    <summary>Screen context</summary>
    <div className="bar">
      <output data-context="" aria-live="polite">{summary}</output>
      <button onClick={read}>Check again</button>
    </div>
    <p className="hint">See which charts VizFootprint would send after each change on this sheet.
      A full view includes every chart. This preview stays in your browser.</p>
  </details>;
}
