export interface RangeDay {
  readonly period: string;
  readonly low: number | null;
  readonly high: number | null;
}

interface Pair { index: number; x: number; low: number; high: number }

export function complete(row: RangeDay): row is RangeDay & { low: number; high: number } {
  const { low, high } = row;
  return typeof low === 'number' && typeof high === 'number' && 90 <= low && low <= high && high <= 122;
}

/** Keep the time slots and scale fixed. A partial day contributes neither price. */
export function rangeLayout(width: number, height: number, rows: readonly RangeDay[]) {
  const baseline = height - 27;
  const step = (width - 40) / Math.max(1, rows.length);
  const x = (index: number) => 34 + step * (index + .5);
  const y = (price: number) => baseline - (price - 90) * (baseline - 28) / 32;
  const runs: Pair[][] = [];
  rows.forEach((row, index) => {
    if (!complete(row)) return;
    const pair = { index, x: x(index), low: y(row.low), high: y(row.high) };
    const run = runs.at(-1);
    if (run?.at(-1)?.index === index - 1) run.push(pair);
    else runs.push([pair]);
  });
  return { baseline, step, x, y, runs };
}

// Equally spaced cubic controls make x linear. Both edges use the same
// monotone blend 3t²−2t³, preserving order and a level tangent at each knot.
function edge(points: readonly Pair[], bound: 'low' | 'high', smooth: boolean) {
  return points.map((to, i) => {
    const end = to.x + ' ' + to[bound];
    if (i === 0) return end;
    if (!smooth) return 'L' + end;
    const from = points[i - 1]!;
    const third = (to.x - from.x) / 3;
    return 'C' + [from.x + third, from[bound], to.x - third, to[bound], end].join(' ');
  }).join(' ');
}

export function rangeBand(points: readonly Pair[], smooth: boolean) {
  if (points.length < 2) return;
  const high = edge(points, 'high', smooth);
  const low = edge([...points].reverse(), 'low', smooth);
  return { path: 'M' + high + ' L' + low + ' Z', high: 'M' + high, low: 'M' + low };
}
