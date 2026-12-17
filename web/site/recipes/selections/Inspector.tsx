import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  applyDashboardUpdate,
  type DashboardContext,
  type DashboardSnapshot,
  type DashboardUpdate,
} from 'vizfootprint/ui/context';

export function Inspector({ context }: { context: DashboardContext }) {
  const current = useSyncExternalStore(context.subscribe, context.read, context.read);
  const prior = useRef<DashboardSnapshot>();
  const [packet, set] = useState<DashboardUpdate>();
  useLayoutEffect(() => {
    if (current.omittedCharts || !current.charts.length || current !== context.read()) return;
    const next = context.forTurn(prior.current);
    if (!applyDashboardUpdate(prior.current, next)) throw Error('Incomplete local update');
    prior.current = current;
    set(next);
  }, [current, context]);
  const bytes = new TextEncoder().encode(JSON.stringify(packet)).length;
  return (
    <details>
      <summary>
        Context sent to the local reader{' '}
        <span>
          {packet?.kind === 'delta' ? 'Delta · ' + packet.changed.length + ' changed' : 'Full'} ·{' '}
          {bytes.toLocaleString()} bytes
        </span>
      </summary>
      <p>
        Each update is applied locally to the preceding picture. Open a new reading to compare it with the complete
        state. No model request is made.
      </p>
      <div className="packets">
        <div>
          <h3>Latest update</h3>
          <pre id="packet">{JSON.stringify(packet, null, 2)}</pre>
        </div>
        <div>
          <h3>Current picture</h3>
          <pre id="picture">{JSON.stringify(current, null, 2)}</pre>
        </div>
      </div>
    </details>
  );
}
