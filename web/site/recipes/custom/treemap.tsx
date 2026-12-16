import { Fragment } from 'react';
import type { Draw } from './contract.js';

/** Split after Tuesday, then divide each strip perpendicular to the first cut.
 * Both passes use sales shares, so tile area is exactly proportional to sales. */
export default function Treemap({ width, height, rows, target }: Draw) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const first = rows[0]!.value + rows[1]!.value;
  const wide = width >= height;
  const along = wide ? width : height;
  const across = wide ? height : width;
  const split = across * first / total;
  let sum = 0;
  const tiles = rows.map((row, i) => {
    if (i === 2) sum = 0;
    const group = i < 2 ? first : total - first;
    const edge = i < 2 ? 0 : split;
    const depth = i < 2 ? split : across - split;
    const start = along * sum / group;
    sum += row.value;
    const length = along * sum / group - start;
    const [x, y, w, h]: [number, number, number, number] =
      wide ? [start, edge, length, depth] : [edge, start, depth, length];
    return { ...row, x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
  });

  return <>
    <g aria-hidden="true" pointerEvents="none" fill="#2a292e" dominantBaseline="middle">
      {tiles.map(({ label, value, color, x, y, w, h, cx, cy }) => {
        // Keep the centre clear for the measured marker, even in short or narrow tiles.
        const side = h < 56;
        return <g key={label} fontSize={w < 110 ? 11 : 13}>
          <rect x={x} y={y} width={w} height={h} fill={color} fillOpacity={.21} stroke="white" strokeWidth={2} />
          <text x={side ? cx - 14 : cx} y={side ? cy : cy - 18} fontWeight={650}
            textAnchor={side ? 'end' : 'middle'}>{label}</text>
          <text x={side ? cx + 14 : cx} y={side ? cy : cy + 18}
            textAnchor={side ? 'start' : 'middle'}>${value}k</text>
        </g>;
      })}
    </g>
    {tiles.map(({ label, cx, cy }, i) => <Fragment key={label}>{target(i, cx, cy)}</Fragment>)}
  </>;
}
