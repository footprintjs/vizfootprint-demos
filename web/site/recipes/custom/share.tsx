import type { Draw } from './contract.js';

// Clockwise from noon. Use cumulative sales for both edges so adjacent arcs meet.
function sector(cx: number, cy: number, radius: number, hole: number, start: number, end: number) {
  const large = end - start > Math.PI ? 1 : 0;
  const at = (r: number, angle: number) => `${cx + r * Math.sin(angle)} ${cy - r * Math.cos(angle)}`;
  const outer = `M${at(radius, start)} A${radius} ${radius} 0 ${large} 1 ${at(radius, end)}`;
  const inner = hole ? `L${at(hole, end)} A${hole} ${hole} 0 ${large} 0 ${at(hole, start)}` : `L${cx} ${cy}`;
  return `${outer} ${inner} Z`;
}

export function Share({ width, height, rows, target, donut }: Draw & { donut: boolean }) {
  const cx = width / 2, cy = height / 2;
  const radius = Math.min(cx, cy) - 45;
  const hole = donut ? radius * .54 : 0;
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const angle = (amount: number) => 2 * Math.PI * (amount / total);
  let sum = 0;
  const slices = rows.map(row => {
    const start = angle(sum);
    sum += row.value;
    const end = angle(sum);
    const mid = (start + end) / 2;
    const point = (r: number) => [cx + r * Math.sin(mid), cy - r * Math.cos(mid)] as const;
    // Keep the same midpoint in both views, including room for the 11px hit area.
    return { ...row, path: sector(cx, cy, radius, hole, start, end),
      labelAt: point(radius + 27), anchor: point(radius * .77) };
  });

  return <>
    <g aria-hidden="true" pointerEvents="none" textAnchor="middle" fill="#172440">
      {slices.map(({ label, value, color, path, labelAt: [x, y] }) => <g key={label}>
        <path d={path} fill={color} stroke="white" strokeWidth={2} />
        <text x={x} y={y - 2} fontSize={12} fontWeight={600}>{label}</text>
        <text x={x} y={y + 12} fontSize={12} fill="#54637c">${value}k</text>
      </g>)}
    </g>
    {donut && <g pointerEvents="none" textAnchor="middle">
      <text x={cx} y={cy - 6} fontSize={11} fill="#54637c">Total</text>
      <text x={cx} y={cy + 13} fontSize={16} fontWeight={650} fill="#172440">${total}k</text>
    </g>}
    {slices.map(({ anchor }, i) => target(i, ...anchor))}
  </>;
}
