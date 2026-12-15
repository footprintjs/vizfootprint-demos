import { MeasuredDot } from '../MeasuredDot.js';
import { memo } from 'react';
import { selectionForView } from 'vizfootprint-ui';
import { useCustomChart } from 'vizfootprint-ui/context';
import type { MarkScreen } from 'vizfootprint-ui/pointer';
import { gallery, view, type Style } from './gallery.js';
import type { Draw } from './contract.js';

type Props = Omit<Draw, 'target'> & {
  style: Style;
  selected: string;
  select: (day: string) => void;
  screen?: MarkScreen;
};

// The renderer chooses the geometry. A single component owns selection,
// the committed chart description and the actual measured SVG targets.
export default memo(function MeasuredWeek({ style, rows, width, height, selected, select, screen }: Props) {
  const { name, channel, draw: Renderer } = gallery[style];
  const { viewId, title, field, unit } = view;
  const refs = useCustomChart({
    viewId, title, kind: 'custom', marks: rows.length, actions: ['select'],
    channels: { day: { field, domain: rows.map(row => row.label) }, [channel]: { field: 'value', unit } },
    details: { glyph: style },
    selection: selectionForView([{ viewId, field, kind: 'point', value: selected }], viewId),
  }, screen);

  function target(i: number, x: number, y: number) {
    const { label, value, color } = rows[i]!;
    return <MeasuredDot key={label} {...{ refs, label, x, y, color, select, selected }}
      measure={value} formatted={'$' + value + 'k'}/>;
  }
  return <svg width={width} height={height} ref={refs?.root} data-chart={style} role="group"
    aria-label={name + ' · daily sales in thousands of US dollars'}>
    <Renderer {...{ width, height, rows, target }} />
  </svg>;
});
