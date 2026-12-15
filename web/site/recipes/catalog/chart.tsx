import { memo } from 'react';
import { selectionForView } from 'vizfootprint-ui';
import { useCustomChart } from 'vizfootprint-ui/context';
import type { MarkScreen } from 'vizfootprint-ui/pointer';
import { MeasuredDot } from '../MeasuredDot.js';
import type { Scene, Recipe, Point } from './contract.js';

interface Props {
  id: string;
  width: number;
  flat: boolean;
  selected: string;
  select: (label: string) => void;
  recipe: Recipe;
  encoding: string;
  scene: Scene;
  screen?: MarkScreen;
}

export const format = (point: Point, unit: string) =>
  unit === 'hour (UTC)'
    ? String(point.value).padStart(2, '0') + ':00 UTC'
    : point.value.toLocaleString('en-US', { maximumSignificantDigits: 12 }) + (unit === 'see label' ? '' : ' ' + unit);

export const Chart = memo(function Chart({
  id,
  width,
  flat,
  recipe,
  encoding,
  scene,
  selected,
  select,
  screen,
}: Props) {
  const { unit, title } = recipe;
  const { points, drawing, omitted, note } = scene;
  const refs = useCustomChart(
    {
      viewId: id,
      title,
      kind: 'custom',
      marks: points.length,
      omitted,
      actions: ['select'],
      channels: { item: { field: 'label' }, value: { field: 'value', unit } },
      details: { glyph: id, flat, encoding, note },
      selection: selectionForView(
        points.some((p) => p.label === selected)
          ? [{ viewId: id, field: 'label', kind: 'point', value: selected }]
          : [],
        id,
      ),
    },
    screen,
  );

  return (
    <svg ref={refs?.root} width="100%" viewBox={`0 0 ${width} 350`} data-chart={id} role="group" aria-label={title}>
      <g className="drawing" aria-hidden="true">
        {drawing}
      </g>
      {points.map((p) => (
        <MeasuredDot
          key={p.label}
          refs={refs}
          x={p.x}
          y={p.y}
          label={p.label}
          measure={p.value}
          formatted={format(p, unit)}
          color={p.color ?? '#3555bb'}
          selected={selected}
          select={select}
        />
      ))}
    </svg>
  );
});
