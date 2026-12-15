import type { Recipe } from '../contract.js';
import { columns } from './shared/plot.js';

const recipe: Recipe = {
  title: 'Pyramid columns',
  unit: 'crates',
  flatEncoding: 'Bar height shows the crate count for each dock. All docks share a zero line.',
  encoding: 'A tip marks the crate count for each loading dock. All docks share a zero line and equal base widths.',
  edit: 'Add 20 crates at Bay C',
  draw({ width, edited, flat }) {
    const { grid, baseline, breadth, labels, points } = columns(width, 'Crates loaded', [
      { label: 'Bay A', value: 48 },
      { label: 'Bay B', value: 78 },
      { label: 'Bay C', value: edited ? 82 : 62 },
      { label: 'Bay D', value: 36 },
    ]);
    // Project the square footprint onto a diamond centred at the axis zero.
    const half = breadth / 2;
    const depth = breadth * 0.15;
    const drawing = (
      <>
        {grid}
        {points.map(({ label, x, y, color }) => {
          const ridge = `${x} ${y} L ${x - half * 0.24} ${baseline + depth}`;
          return flat ? (
            <rect key={label} x={x - half} y={y} width={breadth} height={baseline - y} fill={color} />
          ) : (
            <g key={label} fill={color}>
              <path d={`M ${ridge} L ${x - half} ${baseline - depth * 0.24} Z`} />
              <path d={`M ${ridge} L ${x + half} ${baseline + depth * 0.24} Z`} />
              <path d={`M ${ridge} L ${x + half} ${baseline + depth * 0.24} Z`} fill="#071933" opacity={0.3} />
            </g>
          );
        })}
        {labels}
      </>
    );
    return {
      drawing,
      points,
      note: flat
        ? 'Bar tops line up with the pyramid tips on the same 0–100 scale.'
        : 'The footprint centres sit at zero. Read tip height only. Depth adds no quantity.',
    };
  },
};
export default recipe;
