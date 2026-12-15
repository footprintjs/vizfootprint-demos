import { colors, type Recipe } from '../contract.js';
import { grid, ink } from './map.js';

type Vertex = readonly [east: number, north: number];

/** Shoelace area and centroid for one simple polygon in local planar coordinates. */
export function survey(vertices: readonly Vertex[]) {
  let twiceArea = 0,
    x = 0,
    y = 0;
  vertices.forEach(([a, b], i) => {
    const [c, d] = vertices[(i + 1) % vertices.length]!;
    const cross = a * d - b * c;
    twiceArea += cross;
    x += (a + c) * cross;
    y += (b + d) * cross;
  });
  if (twiceArea === 0) throw new Error('The survey has no area.');
  return { area: Math.abs(twiceArea) / 2, east: x / (3 * twiceArea), north: y / (3 * twiceArea) };
}

export default {
  title: 'Polygon',
  unit: 'm²',
  encoding:
    'Each outline joins the surveyed corners of a seagrass bed in order. Its dot reports the enclosed area, measured from the vertices in meters.',
  edit: 'Extend North by 18 m to the east',
  draw({ width, edited }) {
    const beds: { label: string; vertices: Vertex[] }[] = [
      {
        label: 'North',
        vertices: [
          [8, 78],
          [23, 109],
          [54, 113],
          [edited ? 90 : 72, 87],
          [47, 65],
          [21, 66],
        ],
      },
      {
        label: 'Reef',
        vertices: [
          [88, 104],
          [118, 114],
          [149, 107],
          [153, 73],
          [115, 62],
          [99, 73],
        ],
      },
      {
        label: 'Tide',
        vertices: [
          [6, 18],
          [17, 52],
          [48, 58],
          [73, 43],
          [61, 16],
          [32, 8],
        ],
      },
      {
        label: 'Bay',
        vertices: [
          [86, 8],
          [91, 47],
          [121, 55],
          [153, 37],
          [139, 11],
        ],
      },
    ];
    const scale = Math.min((width - 58) / 160, 2.2);
    const x = (e: number) => width / 2 + 10 + scale * (e - 80);
    const y = (n: number) => 169 - scale * (n - 60);
    const points = beds.map(({ label, vertices }, i) => {
      const { area, east, north } = survey(vertices);
      return { label, x: x(east), y: y(north), value: area, color: colors[i]! };
    });
    return {
      points,
      drawing: (
        <g fontSize={13} fill={ink}>
          <text x={x(0)} y={22}>
            North (m)
          </text>
          <text x={width / 2} y={y(0) + 42} textAnchor="middle">
            East (m)
          </text>
          {[0, 40, 80, 120, 160].map((e) => (
            <g key={e}>
              <path d={`M${x(e)} ${y(0)} V${y(120)}`} stroke={grid} />
              <text x={x(e)} y={y(0) + 19} textAnchor="middle">
                {e}
              </text>
            </g>
          ))}
          {[0, 40, 80, 120].map((n) => (
            <g key={n}>
              <path d={`M${x(0)} ${y(n)} H${x(160)}`} stroke={grid} />
              <text x={x(0) - 9} y={y(n) + 4} textAnchor="end">
                {n}
              </text>
            </g>
          ))}
          {points.map((p, i) => (
            <g key={p.label} textAnchor="middle">
              <polygon
                points={beds[i]!.vertices.map(([e, n]) => `${x(e)},${y(n)}`).join(' ')}
                stroke={p.color}
                strokeWidth={2}
                strokeLinejoin="round"
                fill={p.color}
                fillOpacity={0.16}
              />
              <text x={p.x} y={p.y - 16} fontWeight={600}>
                {p.label}
              </text>
              <text x={p.x} y={p.y + 25}>
                {p.value} m²
              </text>
            </g>
          ))}
        </g>
      ),
      note: 'Both axes use the same distance scale. Each dot is at its bed’s area centroid.',
    };
  },
} satisfies Recipe;
