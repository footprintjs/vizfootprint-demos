import { colors, type Point, type Recipe } from '../contract.js';
import { scale, grid } from './axis.js';

export default {
  title: 'Bubble',
  unit: 'people',
  encoding:
    'Visitors on x, trials on y, paid subscribers by area. Colored axis dots show the two inputs for each campaign.',
  edit: 'Add 14 paid subscribers to Bay',
  draw({ width, edited }) {
    const campaigns = [
      { name: 'Bay', visitors: 140, trials: 54, paid: edited ? 32 : 18 },
      { name: 'Grove', visitors: 290, trials: 138, paid: 51 },
      { name: 'Hill', visitors: 476, trials: 93, paid: 32 },
    ];
    const x = scale(0, 600, 55, width - 15),
      y = scale(0, 180, 284, 46);
    const points: Point[] = [];
    const bubbles = campaigns.map(({ name, visitors, trials, paid }, i) => {
      const cx = x(visitors),
        cy = y(trials),
        r = Math.sqrt(paid) * 4.5;
      const color = colors[i]!;
      points.push(
        { label: name + ' paid', value: paid, x: cx, y: cy, color },
        { label: name + ' visitors', value: visitors, x: cx, y: y(0), color },
        { label: name + ' trials', value: trials, x: x(0), y: cy, color },
      );
      return (
        <g key={name}>
          <path d={`M55 ${cy} H${cx} V284`} fill="none" stroke={color} opacity=".48" strokeDasharray="3 4" />
          <circle cx={cx} cy={cy} r={r} fill={color} fillOpacity=".22" stroke={color} strokeWidth="1.6" />
          <text x={cx} y={cy - r - 10} textAnchor="middle" fontWeight="600">
            {name}
          </text>
        </g>
      );
    });
    return {
      points,
      drawing: (
        <>
          <text x={12} y={20}>
            Trials
          </text>
          {grid([0, 45, 90, 135, 180], y, 55, width - 15)}
          {[0, 150, 300, 450, 600].map((n) => (
            <text key={n} x={x(n)} y={310} textAnchor="middle">
              {n}
            </text>
          ))}
          <text x={width / 2} y={340} textAnchor="middle">
            Visitors
          </text>
          {bubbles}
        </>
      ),
      note: 'Select a circle’s center for paid subscribers. The matching dots on its axes report visitors and trials.',
    };
  },
} satisfies Recipe;
