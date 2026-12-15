import { colors, type Recipe } from '../contract.js';
import { dial } from './shared/dial.js';
import { ink, muted, rule } from './shared/plot.js';

const recipe: Recipe = {
  title: 'Solid progress gauge',
  unit: '%',
  encoding: 'Each ring tracks one production team’s share of its daily quota. Start at the top and read clockwise.',
  edit: 'Raise Packing by 15 points',
  draw({ width, edited }) {
    const cx = width / 2;
    const cy = 180;
    const { locate, arc } = dial(cx, cy, -90, 270);
    const teams = [
      { label: 'Sorting', value: 78, radius: 135 },
      { label: 'Packing', value: edited ? 71 : 56, radius: 98 },
      { label: 'Shipping', value: 41, radius: 61 },
    ];
    const points = teams.map(({ radius, label, value }, i) => ({
      label,
      value,
      color: colors[i]!,
      ...locate(radius, value),
    }));
    const drawing = (
      <g fontSize={14}>
        <text x={cx} y={24} textAnchor="middle" fill={muted}>
          0%
        </text>
        <text x={cx - 135} y={159} textAnchor="middle" fill={muted}>
          100%
        </text>
        {teams.map(({ label, radius, value }, i) => (
          <g key={label}>
            <path d={arc(radius, 0, 100)} stroke={rule} strokeWidth={23} fill="none" />
            <path d={arc(radius, 0, value)} stroke={points[i]!.color} strokeWidth={23} fill="none" />
            <text x={cx - 131} y={cy - radius + 5} fill={ink}>
              {label}
            </text>
            <text x={cx - 15} y={cy - radius + 5} fill={points[i]!.color} textAnchor="end" fontWeight={700}>
              {value}%
            </text>
          </g>
        ))}
      </g>
    );
    return {
      drawing,
      points,
      note: 'Each full track spans 270°. Compare angles or percentages because ring radii differ.',
    };
  },
};
export default recipe;
