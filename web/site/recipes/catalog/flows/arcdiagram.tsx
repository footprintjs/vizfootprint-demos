import { type Recipe } from '../contract.js';
import { ink, marks, nodes, total } from './geometry.js';

export default {
  title: 'Arc diagram',
  unit: 'trips',
  encoding:
    'Each arc joins two ferry stops. Its thickness counts trips in both directions. The number below a stop counts all trips touching it.',
  edit: 'Add 8 Park to Hill trips',
  draw({ width, height, edited }) {
    const links = [
      { from: 'Park', to: 'Pier', value: 26 },
      { from: 'Park', to: 'Hill', value: edited ? 26 : 18 },
      { from: 'Hill', to: 'Pier', value: 23 },
      { from: 'Park', to: 'Quay', value: 11 },
      { from: 'Lake', to: 'Pier', value: 8 },
    ];
    const base = height - 80;
    const stops = nodes(['Park', 'Quay', 'Hill', 'Lake', 'Pier'], links).map((node, i, all) => ({
      ...node,
      x: (width * (i + 0.5)) / all.length,
      y: base,
    }));
    const arcs = links.map(({ from, to, value }) => {
      const a = stops.find((stop) => stop.label === from)!;
      const b = stops.find((stop) => stop.label === to)!;
      const rx = (b.x - a.x) / 2;
      const ry = ((base - 45) * (b.x - a.x)) / (width * 0.8);
      return {
        label: `${from} and ${to}`,
        value,
        x: a.x + rx,
        y: base - ry,
        color: a.color,
        path: `M${a.x} ${base} A${rx} ${ry} 0 0 1 ${b.x} ${base}`,
      };
    });
    return {
      points: marks([...stops, ...arcs]),
      note: `There are ${total(links)} trips. Each contributes to two stop totals. Arc height reflects spacing only.`,
      drawing: (
        <g textAnchor="middle" fill={ink} fontSize={14} fontWeight={600}>
          <line x1={width * 0.1} x2={width * 0.9} y1={base} y2={base} stroke="#adbcd3" strokeWidth={2} />
          {arcs.map(({ label, value, x, y, path, color }) => (
            <g key={label}>
              <path d={path} fill="none" stroke={color} strokeWidth={value * 0.58} strokeOpacity={0.52} />
              <text x={x} y={y - 15}>
                {value}
              </text>
            </g>
          ))}
          {stops.map(({ label, value, x, y, color }) => (
            <g key={label}>
              <circle cx={x} cy={y} r={13} fill={color} stroke="white" strokeWidth={2} />
              <text x={x} y={y + 34}>
                {label}
              </text>
              <text x={x} y={y + 54} fill={color}>
                {value}
              </text>
            </g>
          ))}
        </g>
      ),
    };
  },
} satisfies Recipe;
