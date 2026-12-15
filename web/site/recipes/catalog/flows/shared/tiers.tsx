import { colors } from '../../contract.js';
import { ink, marks } from '../geometry.js';

interface Band {
  label: string;
  value: number;
  top: number;
  bottom: number;
  topRatio: number;
  bottomRatio: number;
}

// Centre each band in the left two thirds. Reserve space for names even when
// a band is too narrow for its own caption.
export function tiers(width: number, bands: Band[], measureAt: 'top' | 'middle') {
  const cx = width / 3;
  const points = bands.map(({ label, value, top, bottom, topRatio, bottomRatio }, i) => {
    const a = topRatio * (cx - 13);
    const b = bottomRatio * (cx - 13);
    const x = cx + (measureAt === 'top' ? a : (a + b) / 2);
    const y = measureAt === 'top' ? top : (top + bottom) / 2;
    return {
      label,
      value,
      x,
      y,
      color: colors[i]!,
      path: `M${cx - a} ${top} H${cx + a} L${cx + b} ${bottom} H${cx - b} Z`,
    };
  });
  const textX = width * 0.7;
  return {
    points: marks(points),
    drawing: (
      <g fill={ink} fontSize={14} fontWeight={600}>
        {points.map(({ label, value, x, y, path, color }) => (
          <g key={label}>
            <path d={path} fill={color} fillOpacity={0.32} stroke="white" strokeWidth={2} />
            <line x1={x + 10} x2={textX - 9} y1={y} y2={y} stroke={color} strokeWidth={1.5} />
            <text x={textX} y={y - 4}>
              {label}
            </text>
            <text x={textX} y={y + 16} fill={color}>
              {value}
            </text>
          </g>
        ))}
      </g>
    ),
  };
}
