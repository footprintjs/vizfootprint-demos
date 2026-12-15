import { colors, type Point, type Recipe } from '../contract.js';
import { scale } from './axis.js';

export default {
  title: 'Bullet',
  unit: 'orders',
  encoding:
    'Horizontal bars show fulfilled orders. A vertical tick marks each goal. The three background bands end at 40, 80 and 120 orders.',
  edit: 'Raise West to its goal',
  draw({ width, edited }) {
    const x = scale(0, 120, 61, width - 16);
    const points: Point[] = [];
    const rows = [
      { name: 'East', actual: 92, goal: 80 },
      { name: 'West', actual: edited ? 85 : 63, goal: 85 },
      { name: 'North', actual: 57, goal: 72 },
    ];
    const marks = rows.map(({ name, actual, goal }, i) => {
      const y = 78 + i * 93;
      points.push(
        { label: name + ' fulfilled', value: actual, x: x(actual), y, color: colors[0] },
        { label: name + ' goal', value: goal, x: x(goal), y: y - 27, color: colors[2] },
      );
      return (
        <g key={name}>
          <text x={5} y={y + 4} fontWeight={600}>
            {name}
          </text>
          {['#edf1f8', '#dfe6f2', '#cdd8ec'].map((fill, j) => (
            <rect key={fill} x={x(40 * j)} y={y - 19} width={x(40) - x(0)} height={38} fill={fill} />
          ))}
          <rect x={x(0)} y={y - 8} width={x(actual) - x(0)} height={16} fill={colors[0]} />
          <path d={`M${x(goal)} ${y - 27}v46`} stroke={colors[2]} strokeWidth={2.4} />
        </g>
      );
    });
    return {
      points,
      drawing: (
        <>
          <text x={5} y={19}>
            Orders
          </text>
          {[0, 40, 80, 120].map((n) => (
            <text key={n} x={x(n)} y={318} textAnchor="middle">
              {n}
            </text>
          ))}
          {marks}
        </>
      ),
      note: 'Blue is fulfilled. Orange is the goal. The two targets stay distinct when West reaches 85 orders.',
    };
  },
} satisfies Recipe;
