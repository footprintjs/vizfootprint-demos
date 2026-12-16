import { Fragment } from 'react';
import type { Draw } from './contract.js';

/** Five positive contributions. The subtotal is a caption, never a sixth observation. */
export default function Waterfall({ width, height, rows, target }: Draw) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const tick = Math.ceil(total / 40) * 10;
  const baseline = height - 30;
  const y = (value: number) => baseline - (baseline - 40) * value / (4 * tick);
  const step = (width - 36) / rows.length;
  const bar = Math.min(86, step * .64);
  let sum = 0;
  const bars = rows.map((row, i) => {
    const bottom = y(sum);
    sum += row.value;
    return { ...row, x: 32 + (i + .5) * step, top: y(sum), bottom };
  });

  return <>
    <g fill="#64626e" fontSize={12} pointerEvents="none">
      <text x={4} y={14}>USD thousands</text>
      <text x={width - 4} y={14} textAnchor="end" fontWeight={650} fill="#2a292e">Subtotal ${total}k</text>
      {[0, tick, 2 * tick, 3 * tick, 4 * tick].map(value => <g key={value}>
        <line x1={30} x2={width - 3} y1={y(value)} y2={y(value)} stroke={value ? '#e8e7ea' : '#97a6bf'}/>
        <text x={24} y={y(value) + 4} textAnchor="end">{value}</text>
      </g>)}
    </g>
    <g aria-hidden="true" pointerEvents="none" textAnchor="middle" fill="#2a292e">
      {bars.map(({ label, color, value, x, top, bottom }, i) => <g key={label}>
        {i > 0 && <line x1={x - step + bar / 2} x2={x - bar / 2} y1={bottom} y2={bottom}
          stroke="#64626e" strokeDasharray="3 2"/>}
        <rect x={x - bar / 2} y={top} width={bar} height={bottom - top}
          fill={color} fillOpacity={.22} stroke={color} />
        <text x={x} y={top - 7} fontSize={step < 45 ? 11 : 12} fontWeight={600}
          stroke="white" strokeWidth={3} paintOrder="stroke">+${value}k</text>
        <text x={x} y={baseline + 21} fontSize={12}>{label}</text>
      </g>)}
    </g>
    {bars.map(({ label, x, top, bottom }, i) =>
      <Fragment key={label}>{target(i, x, (top + bottom) / 2)}</Fragment>)}
  </>;
}
