import { colors, type Recipe } from '../contract.js';
import { dial } from './shared/dial.js';
import { ink, muted, rule } from './shared/plot.js';

const recipe: Recipe = {
  title: 'Pressure gauge',
  unit: 'psi',
  encoding: 'The needle reads line pressure clockwise from 0 to 100 psi. The teal arc marks the operating band.',
  edit: 'Add 18 psi',
  draw({ width, edited }) {
    const cx = width / 2;
    const cy = 184;
    const radius = 118;
    const { locate, arc } = dial(cx, cy, -210, 240);
    const value = edited ? 82 : 64;
    const color = value > 75 ? colors[2] : colors[0];
    const point = { label: 'Line pressure', value, color, ...locate(radius, value) };
    const drawing = (
      <g textAnchor="middle" fill={ink}>
        <g fill="none" strokeWidth={13}>
          <path d={arc(radius, 0, 100)} stroke={rule} />
          <path d={arc(radius, 55, 75)} stroke={colors[1]} />
        </g>
        {Array.from({ length: 21 }, (_, i) => {
          const value = i * 5;
          const major = value % 20 === 0;
          const a = locate(radius + 9, value);
          const b = locate(radius + (major ? 19 : 14), value);
          const label = locate(radius + 35, value);
          return (
            <g key={value}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={muted} strokeWidth={major ? 2 : 1} />
              {major && (
                <text x={label.x} y={label.y + 5} fontSize={14}>
                  {value}
                </text>
              )}
            </g>
          );
        })}
        <line x1={cx} y1={cy} x2={point.x} y2={point.y} stroke={color} strokeWidth={4} />
        <circle cx={cx} cy={cy} r={8} />
        <text x={cx} y={248} fontWeight={650} fontSize={35}>
          {value} <tspan fontSize={18}>psi</tspan>
        </text>
        <text x={cx} y={311} fontSize={15} fill={colors[1]} fontWeight={600}>
          Operating band 55–75 psi
        </text>
      </g>
    );
    return {
      drawing,
      points: [point],
      note:
        value > 75
          ? `Pressure is ${value - 75} psi above the upper operating limit.`
          : `Pressure is inside the band, ${75 - value} psi below the upper limit.`,
    };
  },
};
export default recipe;
