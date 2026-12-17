import { buildDashboard } from 'vizfootprint/def';
import { createSessionView, sessionSource } from 'vizfootprint/ui';

export const readings = Array.from({ length: 64 }, (_, i) => {
  const group = i % 4;
  const x = [20, 37, 67, 80][group]! + Math.round(12 * Math.sin(i * 13.75));
  const y = [24, 57, 44, 74][group]! + Math.round(14 * Math.cos(i * 4.21));
  return {
    id: 'S' + String(i + 1).padStart(2, '0'),
    x,
    y,
    site: ['West', 'East', 'North', 'South'][group]!,
    change: y - 50,
  };
});
Object.assign(readings[1]!, { x: 50, y: 80 });
Object.assign(readings[2]!, { x: 50, y: 80 });
export const points = readings.map((row) => ({ ...row, row, rowIds: [row.id] }));
export async function openBoard() {
  const app = buildDashboard({
    meta: { title: 'Request samples' },
    data: { samples: { key: 'id', rows: readings } },
    defaultTable: 'samples',
    actors: { latency: { actor: 'user' }, change: { actor: 'user' } },
    encodings: [
      { viewId: 'latency', chartKind: 'scatter', channels: ['x', 'y'], initial: { x: 'x', y: 'y' } },
      { viewId: 'change', chartKind: 'bar', channels: ['category'], initial: { category: 'site' } },
    ],
    links: (['match', 'interval'] as const).map((kind) => ({
      source: 'latency',
      kind,
      target: 'change',
      response: 'filter' as const,
    })),
    linkDefault: 'none',
  });
  const view = createSessionView(sessionSource(app.createSession()), { as: 'user' });
  await view.refresh();
  return view;
}
