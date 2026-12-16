import { colors, type Point, type Recipe } from '../contract.js';
import { grid, scale } from './axis.js';

export default {
  title: 'Pareto',
  unit: 'see label',
  encoding:
    'Cases in descending count use the left axis. The right axis shows the cumulative share, rounded to one decimal percent.',
  edit: 'Add 15 returns',
  draw({ width, edited }) {
    const rows = [
      { name: 'Late', n: 36 },
      { name: 'Broken', n: 24 },
      { name: 'Returns', n: edited ? 29 : 14 },
      { name: 'Other', n: 6 },
    ].sort((a, b) => b.n - a.n);
    const total = rows.reduce((sum, r) => sum + r.n, 0);
    const step = (width - 92) / rows.length,
      y = scale(0, 50, 296, 48);
    const points: Point[] = [];
    let running = 0;
    const line: string[] = [];
    const bars = rows.map(({ name, n }, i) => {
      const x = 39 + step * (i + 0.5);
      running += n;
      const percent = (100 * running) / total;
      points.push(
        { label: name + ' cases', value: n, x, y: y(n), color: colors[0] },
        {
          label: 'Through ' + name + ' (%)',
          value: Math.round(percent * 10) / 10,
          x,
          y: y(percent / 2),
          color: colors[2],
        },
      );
      line.push(x + ',' + y(percent / 2));
      return (
        <g key={name}>
          <rect x={x - 0.32 * step} y={y(n)} width={0.64 * step} height={y(0) - y(n)} fill="#a490e5" rx={3} />
          <text textAnchor="middle" x={x} y={320}>
            {name}
          </text>
        </g>
      );
    });
    return {
      points,
      drawing: (
        <>
          <text x={12} y={21}>
            Cases
          </text>
          <text x={width - 10} y={21} textAnchor="end" fill={colors[2]}>
            Cumulative share
          </text>
          {grid([0, 10, 20, 30, 40, 50], y, 39, width - 53)}
          {[0, 20, 40, 60, 80, 100].map((n) => (
            <text key={n} x={width - 44} y={y(n / 2) + 5} fill={colors[2]}>
              {n}%
            </text>
          ))}
          {bars}
          <polyline points={line.join(' ')} fill="none" stroke={colors[2]} strokeWidth={2.5} />
        </>
      ),
      note: `The line ends at 100% across ${total} cases. Adding returns changes both the sort order and the cumulative shares.`,
    };
  },
} satisfies Recipe;
