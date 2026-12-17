import { preparePointIndex } from 'vizfootprint/execution/points';
import { prepareDensePlotAsync } from 'vizfootprint/dense';
import type { Executor } from 'vizfootprint/execution';

export function series(count: number) {
  return Array.from({ length: count }, (_, x) => {
    const t = x / count;
    const y =
      t > 0.63 && t < 0.67
        ? null
        : 46 + Math.sin(t * 22) * 16 + Math.sin(x * 0.1) * 4 + Math.cos(t * 125) * 4 + (x === 0.45 * count ? 56 : 0);
    return { id: 'm' + x, x, y };
  });
}

export async function prepare(
  rows: ReturnType<typeof series>,
  executor: Executor,
  zoom: boolean,
  columns: boolean,
  signal: AbortSignal,
) {
  const start = performance.now();
  const plot = await prepareDensePlotAsync(
    { rows, version: 1 },
    {
      kind: 'line',
      width: 960,
      height: 252,
      ...(columns ? { sampling: 'm4-pixel' as const } : { sampling: 'bucket-envelope' as const, budget: 600 }),
      ...(zoom ? { xRange: [rows.length * 0.4, rows.length * 0.5] as const } : {}),
    },
    { executor, key: 'trace', signal },
  );
  // Search only the marks actually drawn. A small search can stay on the page.
  const index = await preparePointIndex(plot.points, { executor, key: 'visible', signal });
  return { plot, index, elapsed: performance.now() - start };
}
