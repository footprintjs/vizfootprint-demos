import { useLayoutEffect, useState } from 'react';
import type { Connection, Read } from './screenConnection';
export { connectScreen, type Connection, type Read } from './screenConnection';

export function useScreen(connection: Connection, rows: readonly object[], selected: string | null, width: number, guide?: string) {
  const [read, setRead] = useState<Read>();
  const [missing, setMissing] = useState(false);
  useLayoutEffect(() => {
    const { context } = connection;
    let frame = 0;
    let ticket = 0;
    function schedule() {
      connection.invalidate();
      const id = ++ticket;
      cancelAnimationFrame(frame);
      setRead(undefined);
      setMissing(!width);
      if (!width) return;
      frame = requestAnimationFrame(async () => {
        const view = context.read();
        // A lazy view and a refused mount can both have no public descriptions.
        // Only the former is still waiting to request its first reader.
        if (!view.charts.length && connection.awaitingMount()) return;
        if (!view.charts.length || view.omittedCharts || view.charts.some(chart => chart.unavailable !== undefined)) {
          setMissing(true);
          return;
        }
        const next = await connection.receive().catch(() => undefined);
        if (id !== ticket) return;
        setRead(next);
        setMissing(!next);
      });
    }
    const stop = context.subscribe(schedule);
    const stopBindings = connection.onBindings(schedule);
    schedule();
    return () => { stop(); stopBindings(); ticket++; cancelAnimationFrame(frame); };
  }, [connection, rows, selected, width, guide]);
  return { read, missing };
}
