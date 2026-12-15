import { colors } from '../../contract.js';

export const ink = '#112342';
export const muted = '#455b76';
export const rule = '#d9e3ee';

export interface Reading {
  label: string;
  value: number;
}

/** A shared zero and the same units per pixel for the solids and their flat profiles. */
export function upright(width: number, unit: string, maximum: number) {
  const left = 42;
  const baseline = 282;
  const span = width - left - 16;
  const y = (value: number) => baseline - (234 * value) / maximum;
  const grid = (
    <g fill={muted} fontSize={13}>
      <text x={left} y={22} textAnchor="start" fontWeight={600}>
        {unit}
      </text>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const level = (maximum * i) / 5;
        return (
          <g key={i}>
            <text x={left - 10} y={y(level) + 5} textAnchor="end">
              {level}
            </text>
            <line x1={left} x2={left + span} y1={y(level)} y2={y(level)} stroke={i ? rule : '#869ab3'} />
          </g>
        );
      })}
    </g>
  );
  return { left, span, y, baseline, grid };
}

export function columns(width: number, unit: string, rows: Reading[]) {
  const axis = upright(width, unit, 100);
  const step = axis.span / rows.length;
  const breadth = Math.min(88, step * 0.64);
  const points = rows.map(({ label, value }, i) => ({
    label,
    value,
    color: colors[i]!,
    x: axis.left + step * (i + 0.5),
    y: axis.y(value),
  }));
  const labels = (
    <g fontSize={14} fontWeight={600} textAnchor="middle" fill={ink}>
      {points.map(({ label, value, x, y }) => (
        <g key={label}>
          <text x={x} y={y - 21} stroke="white" strokeWidth={4} paintOrder="stroke">
            {value}
          </text>
          <text x={x} y={326}>
            {label}
          </text>
        </g>
      ))}
    </g>
  );
  return { ...axis, breadth, points, labels };
}
