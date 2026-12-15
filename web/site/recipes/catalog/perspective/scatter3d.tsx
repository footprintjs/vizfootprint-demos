import { colors, type Recipe } from '../contract.js';
import { ink, muted, rule } from './shared/plot.js';

const recipe: Recipe = {
  title: '3D survey scatter',
  unit: 'm',
  flatEncoding: 'East runs right and north runs up. The readout below the plot gives each site’s height in metres.',
  encoding:
    'Each dot measures height at a survey site. East runs right, north runs into the scene and height rises vertically.',
  edit: 'Raise C by 3 m',
  draw({ width, edited, flat }) {
    const sites = [
      { id: 'A', east: 2, north: 3, height: 3 },
      { id: 'B', east: 4, north: 7, height: 8 },
      { id: 'C', east: 7, north: 2, height: edited ? 8 : 5 },
      { id: 'D', east: 9, north: 8, height: 6 },
    ];
    // A parallel projection preserves scale along each axis. Flat drops height entirely from position.
    const depthX = flat ? 0 : Math.min(width * 0.21, 125);
    const depthY = flat ? 193 : 66;
    const project = (east: number, north: number, height = 0) => ({
      x: 42 + ((width - 84 - depthX) * east) / 10 + (depthX * north) / 10,
      y: 232 - (depthY * north) / 10 - ((flat ? 0 : 134) * height) / 10,
    });
    const points = sites.map(({ id, east, north, height }, i) => ({
      label: `${id} height (${east} m east, ${north} m north)`,
      value: height,
      color: colors[i]!,
      ...project(east, north, height),
    }));
    const { x: eastEnd } = project(10, 0);
    const { x: northEnd, y: northTop } = project(10, 10);
    const grid = [0, 2, 4, 6, 8, 10];
    const drawing = (
      <g fontSize={13} fill={muted}>
        {grid.map((n) => {
          const e = project(n, 0);
          const eastBack = project(n, 10);
          const left = project(0, n);
          const right = project(10, n);
          return (
            <g key={n}>
              <path
                d={`M${e.x} ${e.y} L${eastBack.x} ${eastBack.y} M${left.x} ${left.y} H${right.x}`}
                stroke={rule}
                fill="none"
              />
              <text x={e.x} y={e.y + 19} textAnchor="middle">
                {n}
              </text>
              {flat && n > 0 && (
                <text x={left.x - 10} y={left.y + 4} textAnchor="end">
                  {n}
                </text>
              )}
            </g>
          );
        })}
        <path d={`M42 ${flat ? northTop : 98} V232 H${eastEnd} L${northEnd} ${northTop}`} fill="none" stroke={muted} />
        <text x={(42 + eastEnd) / 2} y={271} textAnchor="middle">
          East (m)
        </text>
        {flat ? (
          <text x={42} y={24}>
            North (m)
          </text>
        ) : (
          <>
            <text x={14} y={78}>
              Height (m)
            </text>
            {[5, 10].map((n) => (
              <g key={n}>
                <path d={`M37 ${project(0, 0, n).y} h10`} stroke={muted} />
                <text x={30} y={project(0, 0, n).y + 4} textAnchor="end">
                  {n}
                </text>
              </g>
            ))}
            <text x={northEnd + 9} y={northTop + 4}>
              10
            </text>
            <text x={width - 10} y={231} textAnchor="end">
              North (m)
            </text>
          </>
        )}
        {sites.map(({ id, east, north, height }, i) => {
          const { x, y, color } = points[i]!;
          const floor = project(east, north);
          const cellX = ((i + 0.5) * width) / sites.length;
          return (
            <g key={id}>
              {!flat && (
                <g stroke={color}>
                  <line x1={x} y1={y} x2={floor.x} y2={floor.y} strokeDasharray="4 3" strokeWidth={1.8} />
                  <path d={`M${floor.x - 5} ${floor.y} h10`} strokeWidth={2} />
                </g>
              )}
              <text
                x={x + 12}
                y={y - 8}
                stroke="white"
                strokeWidth={4}
                paintOrder="stroke"
                fill={color}
                fontWeight={700}
                fontSize={15}
              >
                {id}
              </text>
              <line x1={cellX - 36} x2={cellX + 36} y1={287} y2={287} stroke={color} strokeWidth={2} />
              <text x={cellX} y={307} textAnchor="middle" fill={color} fontWeight={700}>
                {id}
              </text>
              <text x={cellX} y={330} textAnchor="middle" fill={ink} fontSize={14}>
                {east} / {north} / <tspan fontWeight={700}>{height}</tspan>
              </text>
            </g>
          );
        })}
      </g>
    );
    return {
      drawing,
      points,
      note: flat
        ? 'Top view. Each site shows east / north / height in metres. Raising C leaves its map position fixed.'
        : 'Dashed lines meet the ground. Read east / north / height in metres beneath each site.',
    };
  },
};
export default recipe;
