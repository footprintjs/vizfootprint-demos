import { MeasuredDot } from '../MeasuredDot.js';
import { memo } from 'react';
import { selectionForView } from 'vizfootprint-ui';
import { useCustomChart } from 'vizfootprint-ui/context';
import type { MarkScreen } from 'vizfootprint-ui/pointer';
import { RangePlot, type RangeStyle } from './plot.js';
import { endpoint, endpoints, styles, view, type Day } from './series.js';

interface Props {
  style: RangeStyle;
  width: number;
  rows: readonly Day[];
  selected: string;
  select: (id: string) => void;
  screen?: MarkScreen;
}

export default memo(function MeasuredRange({ style, width, rows, selected, select, screen }: Props) {
  const { viewId, title, unit, field } = view;
  const visible = endpoints(rows);
  const omitted = rows.length - visible.length / 2;
  const refs = useCustomChart({
    viewId, title, kind: 'custom', marks: visible.length, omitted, actions: ['select'],
    channels: {
      x: { field: 'period', domain: rows.map(d => d.period), scale: 'band' },
      y: { label: 'Low and high', unit, domain: [90, 122], scale: 'linear' },
    },
    details: { glyph: style, omittedPeriods: omitted, observations: 'daily low and high' },
    selection: selectionForView(visible.some(p => p.name === selected)
      ? [{ viewId, field, kind: 'point', value: selected }] : [], viewId),
  }, screen);

  function target(i: number, bound: 'low' | 'high', x: number, y: number) {
    const row = rows[i]!;
    const label = endpoint(row.period, bound);
    const measure = row[bound]!;
    return <MeasuredDot key={label} {...{ refs, label, measure, x, y, select, selected }}
      color={bound === 'low' ? '#007776' : '#5031b7'} formatted={'$' + measure}/>;
  }
  return <svg width={width} height={300} ref={refs?.root} data-chart={style} role="group"
    aria-label={styles[style] + ' · daily low and high prices in dollars · ' + omitted + ' periods omitted'}>
    <RangePlot {...{ width, height: 300, style, rows, target }}/>
  </svg>;
});
