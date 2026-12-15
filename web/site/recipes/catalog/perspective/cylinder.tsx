import type { Recipe } from '../contract.js';
import { columns } from './shared/plot.js';

const recipe: Recipe = {
  title: 'Cylinder columns',
  unit: 'litres',
  flatEncoding: 'Vertical bars show liquid volume in litres for four tanks. Read the top of each bar.',
  encoding: 'Four tanks have equal diameters. The centre of each upper ellipse marks the liquid volume in litres.',
  edit: 'Drain 24 L from Tank 2',
  draw({ width, edited, flat }) {
    const { grid, baseline, breadth, labels, points } = columns(width, 'Liquid volume (L)', [
      { label: 'Tank 1', value: 68 },
      { label: 'Tank 2', value: edited ? 60 : 84 },
      { label: 'Tank 3', value: 42 },
      { label: 'Tank 4', value: 57 },
    ]);
    // The near half of the bottom rim is visible. The far half is concealed by the wall.
    const rx = breadth / 2;
    const ry = breadth * 0.14;
    const drawing = (
      <>
        {grid}
        {points.map(({ label, x, y, color }) =>
          flat ? (
            <rect key={label} x={x - rx} y={y} width={breadth} height={baseline - y} fill={color} />
          ) : (
            <g key={label} fill={color}>
              <path d={`M${x - rx} ${y} V${baseline} a${rx} ${ry} 0 0 0 ${breadth} 0 V${y} Z`} />
              <ellipse cx={x} cy={y} rx={rx} ry={ry} stroke={color} strokeWidth={2} />
              <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="white" opacity={0.57} />
            </g>
          ),
        )}
        {labels}
      </>
    );
    return {
      drawing,
      points,
      note: flat
        ? 'Bar heights use the same 0–100 L scale and zero line as the tank readings.'
        : 'Measure centre to centre from the zero line. The curved rims show depth only.',
    };
  },
};
export default recipe;
