import { useMemo } from 'react';
import { roomyExtent } from 'vizfootprint-ui';
import { VizFrame, type VizFrameLayer } from 'vizfootprint-ui/frame';
import { VizLine } from 'vizfootprint-ui/line';
import { colors, type RecipeProps } from '../contract.js';
import { salesGuide } from '../guides.js';
import { useSalesLayers } from '../layers.js';
import './compare.css';

const series = [
  { field: 'prior', title: 'Prior year' },
  { field: 'actual', title: 'Current year' },
] as const;
const unit = 'USD thousands';

export default function Compare(props: RecipeProps) {
  const { rows, width, height } = props;
  const { layer, range } = useSalesLayers(props, 'prior');
  const lines = useMemo(() => series.map(({ field, title }) => ({
    field, title,
    // Keep every slot. VizLine leaves a gap and counts the missing reading.
    data: rows.map(row => ({ category: row.label, value: row[field] ?? NaN, rowIds: [row.id] })),
  })), [rows]);
  const values = lines.flatMap(line => line.data).filter(p => Number.isFinite(p.value));
  const yTarget = salesGuide(rows, props.guide ?? 'off');
  const [lo, hi] = roomyExtent(values, p => p.value, undefined);
  // Leave room for the native crowding badge above the highest point on narrow screens.
  const y = [lo, width < 360 ? hi + (hi - lo) * 0.12 : hi] as const;
  const domain = { categories: rows.map(row => row.label), y, yTarget };
  const title = 'Monthly sales, current and prior year' + (yTarget ? ' — ' + yTarget.label + ' for current year' : '');

  const layers: VizFrameLayer[] = lines.map(({ field, title, data }) => ({
    kind: 'line', layerId: field,
    render: draw => <VizLine {...draw} {...layer(field)} ariaLabel={title + ' sales'}
      data={data} dateField="label" xLabel="Month" valueField={field}
      fieldLabels={[{ field, label: title, unit }]} colorOf={() => colors[field]} />,
  }));

  return <>
    <VizFrame viewId="sales" warningPlacement="badge" ariaLabel={title} className="recipe-compare"
      width={width} height={height} domain={domain} layers={layers}
      x={{ field: 'label', scale: 'categorical', label: 'Month' }}
      y={{ scale: 'quantitative', label: 'Sales (' + unit + ')', declared: true }} />
    {range && <p role="status">Choose one month at a time to compare both years.</p>}
  </>;
}
