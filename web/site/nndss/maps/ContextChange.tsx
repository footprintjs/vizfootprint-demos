import { useEffect, useRef, useState } from 'react';
import type { DashboardContext, DashboardSnapshot } from 'vizfootprint-ui/context';

/** Read after commit. Compare with the last observed picture, including after time travel. */
export function ContextChange({ context }: { context: DashboardContext }) {
  const previous = useRef<DashboardSnapshot>();
  const [summary, show] = useState({ changed: 'Preparing…', bytes: 0 });
  function read() {
    const update = context.forTurn(previous.current);
    previous.current = context.read();
    const changed = update.kind === 'full' ? 'Full view' :
      update.changed.map(item => item.chart.viewId).join(' + ') || 'No change';
    show({ changed, bytes: new TextEncoder().encode(JSON.stringify(update)).length });
  }
  useEffect(() => {
    let frame: number;
    function refresh() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    }
    const stop = context.subscribe(refresh);
    refresh();
    return () => { stop(); cancelAnimationFrame(frame); };
  }, [context]);
  return <section className="map-context">
    <span>Screen context</span><strong data-context="">{summary.changed}</strong>
    <span>{summary.bytes.toLocaleString('en-US')} bytes</span>
    <button onClick={read}>Check again</button>
  </section>;
}
