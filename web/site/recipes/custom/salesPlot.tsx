import { Fragment } from 'react';
import type { Draw } from './contract.js';

/** Keep the zero baseline, ticks and point positions fixed across recipe changes and edits. */
export function salesPlot({ width, height, rows, target }: Draw) {
  const baseline = height - 30;
  const y = (value: number) => baseline - (baseline - 36) * value / 80;
  const step = (width - 60) / (rows.length - 1);
  const points = rows.map((row, i) => ({ ...row, x: 40 + step * i, y: y(row.value) }));
  const axes = <g fill="#54637c" fontSize={12} pointerEvents="none">
    <text x={5} y={14} fontWeight={600}>Sales · USD thousands</text>
    {[0, 20, 40, 60, 80].map(value => <g key={value}>
      <line x1={27} x2={width - 5} y1={y(value)} y2={y(value)} stroke={value ? '#e1e7f0' : '#97a6bf'}/>
      <text x={19} y={y(value) + 4} textAnchor="end">{value}</text>
    </g>)}
    {points.map(({ label, x }) => <text key={label} x={x} y={baseline + 21}
      textAnchor="middle" fill="#354660">{label}</text>)}
  </g>;
  const markers = points.map(({ label, x, y }, i) => <Fragment key={label}>{target(i, x, y)}</Fragment>);
  return { axes, baseline, points, markers };
}
