import { colors, type Recipe } from '../contract.js';
import { grid, ink } from './map.js';

const pixelsPerUnit = 31;

export function current(east: number, north: number) {
  return {
    speed: Math.hypot(east, north),
    dx: east * pixelsPerUnit,
    dy: -north * pixelsPerUnit,
  };
}

function Arrow({ east, north }: { east: number; north: number }) {
  const { speed, dx, dy } = current(east, north);
  const length = speed * pixelsPerUnit;
  return (
    <g transform={`rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})`}>
      <path d={`M0 0 H${length - 5}`} stroke={colors[1]} strokeWidth={3} />
      <path d={`M${length} 0 l-10 -5 v10 Z`} fill={colors[1]} />
    </g>
  );
}

export default {
  title: 'Vector',
  unit: 'm/s',
  encoding:
    'At each buoy, an arrow points along the current. Its length shows speed, calculated from eastward and northward velocity.',
  edit: 'Add 0.8 m/s eastward at B2',
  draw({ width, edited }) {
    const velocities = [
      [
        [0.6, 0.4],
        [1.0, 0.3],
        [1.1, -0.3],
        [0.5, -0.6],
      ],
      [
        [0.3, 0.8],
        [edited ? 1.4 : 0.6, 0.5],
        [0.4, -0.6],
        [-0.3, -1.2],
      ],
      [
        [-0.3, 0.7],
        [-0.8, 0.2],
        [-1.1, -0.2],
        [-0.8, -0.6],
      ],
    ] as const;
    const x = (col: number) => 61 + (col * (width - 111)) / 3;
    const y = (row: number) => 93 + row * 90;
    const columns = ['A', 'B', 'C', 'D'];
    const points = velocities.flatMap((row, i) =>
      row.map(([east, north], j) => ({
        label: `${columns[j]}${i + 1}`,
        value: Number(current(east, north).speed.toFixed(2)),
        x: x(j),
        y: y(i),
        color: colors[0],
      })),
    );
    return {
      points,
      drawing: (
        <g fill={ink} fontSize={14}>
          <g transform="translate(15 20)">
            <Arrow east={1} north={0} />
            <text x={42} y={5}>
              1 m/s
            </text>
          </g>
          <text x={width - 15} y={25} textAnchor="end">
            North ↑
          </text>
          {columns.map((name, j) => (
            <g key={name}>
              <text x={x(j)} y={53} textAnchor="middle">
                {name}
              </text>
              <path d={`M${x(j)} 62 V316`} stroke={grid} strokeDasharray="4 4" />
            </g>
          ))}
          {velocities.map((row, i) => (
            <g key={i}>
              <text x={13} y={y(i) + 5}>
                {i + 1}
              </text>
              <path d={`M30 ${y(i)} H${width - 15}`} stroke={grid} strokeDasharray="4 4" />
              {row.map(([east, north], j) => (
                <g key={j} transform={`translate(${x(j)} ${y(i)})`}>
                  <Arrow east={east} north={north} />
                </g>
              ))}
            </g>
          ))}
        </g>
      ),
      note: 'The dot is the buoy. Read speed from the center of the dot to the arrow tip using the 1 m/s reference.',
    };
  },
} satisfies Recipe;
