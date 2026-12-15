import { useLayoutEffect, useState } from 'react';
import type { Month } from './contract.js';
import type { Connection, Read } from './screen.js';

export function useScreen(connection: Connection, rows: readonly Month[], selected: string | null, width: number) {
  const [read, setRead] = useState<Read>();
  const [missing, setMissing] = useState(false);
  useLayoutEffect(() => {
    if (!width) return;
    const { context } = connection;
    let frame = 0;
    let ticket = 0;
    function schedule() {
      connection.invalidate();
      const id = ++ticket;
      cancelAnimationFrame(frame);
      setRead(undefined);
      setMissing(false);
      // Lazy layers register on commit. Do not advance a partial picture.
      frame = requestAnimationFrame(async () => {
        const view = context.read();
        if (!view.charts.length || view.omittedCharts) return;
        const next = await connection.receive().catch(() => undefined);
        if (id !== ticket) return;
        setRead(next);
        setMissing(!next);
      });
    }
    const stop = context.subscribe(schedule);
    schedule();
    return () => { stop(); ticket++; cancelAnimationFrame(frame); };
  }, [connection, rows, selected, width]);
  return { read, missing };
}
