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
    const active = selected === label;
    return <g key={label} role="button" aria-pressed={active} aria-label={label + ', $' + value + 'k'}
      tabIndex={0} transform={`translate(${x} ${y})`} onClick={() => select(label)}
      onKeyDown={e => {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); select(label); }
      }}>
      <circle r={11} fill="transparent"/>
      {active && <circle r={8} fill="none" stroke="#112342" strokeWidth={2}/>}
      <circle ref={refs?.mark({ key: label, label, measure: value, outline: active ? 'selected' : 'none' })}
        data-day={label} r={5} fill={color} stroke="white" strokeWidth={2}/>
    </g>;
  }
  return <svg width={width} height={height} ref={refs?.root} data-chart={style} role="group"
    aria-label={name + ' · daily sales in thousands of US dollars'}>
    <Renderer {...{ width, height, rows, target }} />
  </svg>;
});
