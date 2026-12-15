import { colors, type Point, type Recipe } from '../contract.js';
import { scale, grid } from './axis.js';

export default {
  title: 'Error bars',
  unit: 'ms',
  encoding:
    'Median response time by region. Whiskers show the supplied 10th and 90th percentiles. Each bound has its own target.',
  edit: 'Raise the West upper bound by 10 ms',
  draw({ width, edited }) {
    const rows = [
      { region: 'North', values: [13, 26, 52] },
      { region: 'West', values: [26, 45, edited ? 85 : 75] },
      { region: 'East', values: [23, 23, 60] },
    ];
    const y = scale(0, 100, 294, 48),
      points: Point[] = [];
    const marks = rows.map(({ region, values }, i) => {
      const cx = 46 + ((width - 60) * (i + 0.5)) / 3;
      const [low, mid, high] = values as [number, number, number];
      return (
        <g key={region}>
          <path
            d={`M${cx} ${y(low)} V${y(high)} M${cx - 23} ${y(low)}h46 M${cx - 23} ${y(high)}h46`}
            fill="none"
            stroke="#7484a8"
            strokeWidth="2"
          />
          {values.map((value, j) => {
            const dx = low === mid && j < 2 ? (j === 0 ? -16 : 16) : 0;
            points.push({
              label: region + ' ' + ['P10', 'median', 'P90'][j],
              value,
              x: cx + dx,
              y: y(value),
              color: colors[j],
            });
            return <line key={j} x1={cx} x2={cx + dx} y1={y(value)} y2={y(value)} stroke="#7484a8" strokeWidth={2} />;
          })}
          <text x={cx} y={322} textAnchor="middle">
            {region}
          </text>
        </g>
      );
    });
    return {
      points,
      drawing: (
        <>
          <text x={10} y={20}>
            Latency · ms
          </text>
          {grid([0, 20, 40, 60, 80, 100], y, 46, width - 12)}
          {marks}
        </>
      ),
      note: 'East has a tie at 23 ms. The lower bound is on the left and the median on the right. Each keeps its own target.',
    };
  },
} satisfies Recipe;
