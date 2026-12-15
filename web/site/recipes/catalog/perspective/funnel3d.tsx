import { colors, type Recipe } from '../contract.js';
import { bars, captions } from './shared/stages.js';

const recipe: Recipe = {
  title: '3D funnel',
  unit: 'visitors',
  flatEncoding: 'Horizontal bars show how many visitors reached each stage. Read the dot at the end of each bar.',
  encoding: 'Read the upper rim of each stage. Its diameter is proportional to the visitors who reached that stage.',
  edit: 'Add 120 checkouts',
  draw({ width, edited, flat }) {
    const rows = [
      { label: 'Visited', value: 960 },
      { label: 'Cart', value: 620 },
      { label: 'Checkout', value: edited ? 440 : 320 },
      { label: 'Purchased', value: 180 },
    ];
    if (flat) return bars(width, rows, 1000, 'visitors');

    const radius = (value: number) => ((width - 154) * value) / 2000;
    const cx = 20 + radius(1000);
    const points = rows.map((row, i) => ({
      ...row,
      color: colors[i]!,
      x: cx + radius(row.value),
      y: 48 + i * 72,
    }));
    const drawing = (
      <>
        {points.map(({ label, value, color, y }, i) => {
          // All circles share a viewing angle. The last stage ends in a straight neck.
          const a = radius(value);
          const b = radius(rows[i + 1]?.value ?? value);
          const tilt = 15 / radius(1000);
          const bottom = y + 50;
          return (
            <g key={label} fill={color}>
              <path d={`M${cx - a} ${y} L${cx - b} ${bottom} a${b} ${b * tilt} 0 0 0 ${2 * b} 0 L${cx + a} ${y} Z`} />
              <ellipse cx={cx} cy={y} rx={a} ry={a * tilt} stroke={color} strokeWidth={2} />
              <ellipse cx={cx} cy={y} rx={a} ry={a * tilt} fill="white" opacity={0.55} />
            </g>
          );
        })}
        {captions(points, width)}
      </>
    );
    return { drawing, points, note: 'Dots mark the right edges of the upper rims. Height and depth carry no count.' };
  },
};
export default recipe;
