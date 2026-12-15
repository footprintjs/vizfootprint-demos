import { colors, type Recipe } from '../contract.js';
import { ink, sea, Swatches } from './map.js';

// A polar model in local kilometres, with the summit at the origin.
// The same shoreline function determines a point's height and a contour's radius.
const coast = (a: number) => 1 + 0.15 * Math.cos(3 * a - 0.7) + 0.09 * Math.sin(2 * a) + 0.06 * Math.sin(5 * a);
export function radius(angle: number, level: number, peak: number) {
  return coast(angle) * Math.sqrt(1 - level / peak);
}
export function elevation(east: number, north: number, peak: number) {
  const fraction = Math.hypot(east, north) / coast(Math.atan2(north, east));
  return peak * (1 - fraction ** 2);
}

const sites = [
  { label: 'Ridge', east: -0.42, north: 0.5 },
  { label: 'Mill', east: 0.52, north: 0.26 },
  { label: 'Lookout', east: 0, north: -0.04 },
  { label: 'Orchard', east: -0.59, north: -0.53 },
  { label: 'Quarry', east: 0.33, north: -0.64 },
];

export default {
  title: 'Contour',
  unit: 'm',
  encoding:
    'Each line connects places at the same modeled elevation on an island. Darker bands are higher. Dots report the height at five fixed sites.',
  edit: 'Raise the summit by 12 m',
  draw({ width, edited }) {
    const peak = edited ? 56 : 44;
    const scale = 124;
    const x = (east: number) => width / 2 + scale * east;
    const y = (north: number) => 187 - scale * north;
    const levels = [0, 10, 20, 30, 40, 50];
    const points = sites.map(({ label, east, north }) => ({
      label,
      x: x(east),
      y: y(north),
      value: Number(elevation(east, north, peak).toFixed(1)),
      color: colors[2],
    }));
    return {
      points,
      drawing: (
        <>
          <Swatches width={width} title="Height (m)" labels={levels.map(String)} />
          {levels
            .filter((level) => level < peak)
            .map((level, i) => {
              const ring = Array.from({ length: 180 }, (_, k) => {
                const a = (2 * Math.PI * k) / 180;
                const r = radius(a, level, peak);
                return `${x(r * Math.cos(a))},${y(r * Math.sin(a))}`;
              });
              return <polygon key={level} points={ring.join(' ')} fill={sea[i]} stroke="#264d6d" strokeWidth={1.1} />;
            })}
          <g
            fontSize={13}
            fontWeight={600}
            textAnchor="middle"
            fill={ink}
            stroke="white"
            strokeWidth={3}
            paintOrder="stroke"
          >
            {points.map((p) => (
              <text key={p.label} x={p.x} y={p.y - 16}>
                {p.label}
              </text>
            ))}
          </g>
          <path d={`M16 329 v5 h${scale / 2} v-5`} fill="none" stroke={ink} strokeWidth={2} />
          <text x={16 + scale / 4} y={322} fill={ink} fontSize={13} textAnchor="middle">
            500 m
          </text>
        </>
      ),
      note: `The summit is ${peak} m above sea level. Each color starts at its labeled height and extends to the next contour or summit.`,
    };
  },
} satisfies Recipe;
