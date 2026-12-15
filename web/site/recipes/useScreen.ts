import { useLayoutEffect, useState } from 'react';
import { createDashboardContext } from 'vizfootprint-ui/context';
import { createVizDashboardAssistant } from 'vizfootprint-ui/pointer';
import {
  applyDashboardUpdate, applyMeasurementUpdate, type DashboardSnapshot, type MeasurementSnapshot, type ScreenChart,
} from 'vizfootprint-ui/screen';

// Retain both accepted packets for one dataset and one set of authorized charts.
export function connectScreen(scope: string, charts: readonly ScreenChart[], frames: readonly string[] = [], pairedPoints = false) {
  const context = createDashboardContext();
  const expected = charts.map(chart => chart.viewId);
  let revision = 0;
  const assistant = createVizDashboardAssistant(context, {
    charts, frames, pairedPoints, showCursor: true,
    glide: true, pointBeforeAnswer: true, scope: () => scope, revision: () => String(revision),
  });
  let descriptions: DashboardSnapshot | undefined;
  let picture: MeasurementSnapshot | undefined;

  async function receive() {
    const turn = await assistant.prepareWithMeasurements(!!picture);
    if (!turn.current()) return;
    const packet = turn.measurements;
    const next = applyDashboardUpdate(descriptions, turn.packet);
    const read = applyMeasurementUpdate(picture, packet);
    if (!packet.ok || !read || !next) {
      picture = descriptions = undefined;
      return;
    }
    picture = read;
    descriptions = next;
    turn.acknowledge();
    return {
      picture: read, packet, structure: turn.packet,
      async point(label: string) {
        const hits = read.marks.filter(mark => mark.label === label);
        const [subject, peer] = hits;
        if (!subject || hits.length > (pairedPoints ? 2 : 1) || !turn.current()) return 0;
        const shown = await turn.showFinding({ snapshot: read.snapshot, subject, peer });
        return turn.current() && shown.ok ? hits.length : 0;
      },
    };
  }
  return {
    context, expected, screen: assistant.marks, receive,
    onBindings: assistant.subscribe,
    awaitingMount() {
      const bindings = assistant.usable({ detailed: true });
      return bindings.length > 0 && bindings.every(binding => binding.state === 'unhanded');
    },
    invalidate() { revision++; },
    close() { assistant.dispose(); },
  };
}

export type Connection = ReturnType<typeof connectScreen>;
export type Read = NonNullable<Awaited<ReturnType<Connection['receive']>>>;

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
