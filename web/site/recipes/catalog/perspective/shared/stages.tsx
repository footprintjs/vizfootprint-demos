import { colors, type Point, type Scene } from '../../contract.js';
import { ink, muted, rule, type Reading } from './plot.js';

export function captions(points: Point[], width: number) {
  const labelX = width - 102;
  return (
    <g fill={ink}>
      {points.map(({ label, value, x, y }) => (
        <g key={label}>
          <line x1={x + 9} x2={labelX - 10} y1={y} y2={y} stroke="#8194ae" />
          <text x={labelX} y={y - 3} fill={muted} fontSize={14}>
            {label}
          </text>
          <text x={labelX} y={y + 17} fontSize={18} fontWeight={650}>
            {value}
          </text>
        </g>
      ))}
    </g>
  );
}

/** Straight lengths with a common origin make the individual stages comparable. */
export function bars(width: number, rows: Reading[], max: number, unit: string): Scene {
  const left = 26;
  const span = width - 160;
  const points = rows.map((row, i) => ({
    ...row,
    color: colors[i]!,
    x: left + (span * row.value) / max,
    y: 57 + i * 70,
  }));
  const drawing = (
    <>
      {[0, 0.5, 1].map((fraction) => {
        const x = left + fraction * span;
        return (
          <g key={fraction}>
            <path d={`M ${x} 23 V 301`} stroke={fraction ? rule : muted} />
            <text x={x} y={325} textAnchor="middle" fill={muted} fontSize={13}>
              {max * fraction}
            </text>
          </g>
        );
      })}
      {points.map(({ x, y, color, label }) => (
        <rect key={label} x={left} y={y - 15} width={x - left} height={30} fill={color} />
      ))}
      {captions(points, width)}
    </>
  );
  return { drawing, points, note: `Each bar starts at zero. The common scale runs to ${max} ${unit}.` };
}
