import { Fragment, type ReactNode } from 'react';
import { rangeBand, rangeLayout, type RangeDay } from './geometry.js';

export type RangeStyle = 'columns' | 'dumbbell' | 'area' | 'smooth';

interface Props {
  style: RangeStyle;
  width: number;
  height: number;
  rows: readonly RangeDay[];
  target: (index: number, bound: 'low' | 'high', x: number, y: number) => ReactNode;
}

export function RangePlot({ style, width, height, rows, target }: Props) {
  const { baseline, step, x, y, runs } = rangeLayout(width, height, rows);
  const pairs = runs.flat();
  const column = Math.min(step * .56, 76);
  return <>
    <g pointerEvents="none" fill="#54637c" fontSize={12}>
      <text x={4} y={14} fontWeight={600}>Price · USD</text>
      {[90, 100, 110, 120].map(price => <g key={price}>
        <line x1={32} x2={width - 6} y1={y(price)} y2={y(price)} stroke={price === 90 ? '#97a6bf' : '#e1e7f0'} />
        <text x={25} y={y(price) + 4} textAnchor="end">{price}</text>
      </g>)}
      {rows.map(({ period }, i) => <text key={period} x={x(i)} y={baseline + 20}
        textAnchor="middle" fill="#354660">{period}</text>)}
    </g>
    <g aria-hidden="true" pointerEvents="none">
      {style === 'columns' && pairs.map(p =>
        <rect key={p.index} data-range-column={p.index} x={p.x - column / 2} y={p.high}
          width={column} height={p.low - p.high} fill="#dce8fa" stroke="#7098cd" rx={3} />)}
      {style === 'dumbbell' && pairs.map(p =>
        <line key={p.index} data-range-dumbbell={p.index} x1={p.x} x2={p.x} y1={p.low} y2={p.high}
          stroke="#87a0c2" strokeWidth={4} />)}
      {(style === 'area' || style === 'smooth') && runs.map((run, i) => {
        const band = rangeBand(run, style === 'smooth');
        return band && <g key={i}>
          <path data-range-band={i} d={band.path} fill="#dfedfb" />
          <path data-range-edge="high" d={band.high} stroke="#3157b7" strokeWidth={2} fill="none" />
          <path data-range-edge="low" d={band.low} stroke="#007776" strokeWidth={2} fill="none" />
        </g>;
      })}
    </g>
    {pairs.map(p => <Fragment key={p.index}>
      {target(p.index, 'low', p.x, p.low)}
      {target(p.index, 'high', p.x, p.high)}
    </Fragment>)}
  </>;
}
