import { colors, type Recipe } from '../contract.js';
import { grid, ink } from './map.js';

/** Positions are recorded from left to right, across all four rows. */
export function seats() {
  return [10, 16, 20, 26]
    .flatMap((count, row) => {
      const radius = 58 + 29 * row;
      return Array.from({ length: count }, (_, i) => {
        const angle = ((i + 0.5) * Math.PI) / count;
        return { angle, x: -radius * Math.cos(angle), y: -radius * Math.sin(angle) };
      });
    })
    .sort((a, b) => a.angle - b.angle);
}

export default {
  title: 'Item',
  unit: 'seats',
  encoding:
    'Every circle in the chamber is one council seat. Color groups seats by district. The four dots below the chamber report district totals.',
  edit: 'Move 5 seats from Bay to Hill',
  draw({ width, edited }) {
    const positions = seats();
    const counts = [edited ? 18 : 23, 14, edited ? 24 : 19, 16];
    const keyWidth = Math.min(width / 2, 204);
    const points = ['Bay', 'Island', 'Hill', 'Port'].map((label, i) => ({
      label,
      color: colors[i]!,
      value: counts[i]!,
      x: width / 2 + ((i % 2) - 1) * keyWidth + 28,
      y: 252 + Math.floor(i / 2) * 51,
    }));
    const owners = points.flatMap((p) => Array<string>(p.value).fill(p.color));
    return {
      points,
      drawing: (
        <g fill={ink}>
          {positions.map(({ x, y }, i) => (
            <circle key={i} cx={width / 2 + x} cy={189 + y} r={7} fill={owners[i]} />
          ))}
          <text x={width / 2} y={172} textAnchor="middle" fontWeight={700} fontSize={25}>
            {positions.length}
          </text>
          <text x={width / 2} y={191} textAnchor="middle" fontSize={14}>
            seats
          </text>
          <path d={`M${width / 2 - keyWidth + 14} 217 h${2 * keyWidth - 28}`} stroke={grid} />
          {points.map((p) => (
            <g key={p.label} fontSize={16}>
              <text x={p.x + 19} y={p.y + 5}>
                {p.label}
              </text>
              <text x={p.x + keyWidth - 52} y={p.y + 5} textAnchor="end" fontWeight={650}>
                {p.value}
              </text>
            </g>
          ))}
        </g>
      ),
      note: 'Seats are grouped by district from left to right. Reassigning seats changes the colors while keeping the 72 positions fixed.',
    };
  },
} satisfies Recipe;
