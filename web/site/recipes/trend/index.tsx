import { useMemo } from 'react';
import { VizBar } from 'vizfootprint-ui/bar';
import { VizFrame } from 'vizfootprint-ui/frame';
import { VizLine } from 'vizfootprint-ui/line';
import { colors, type RecipeProps } from '../contract.js';
import { salesGuide } from '../guides.js';
import { useSalesLayers } from '../layers.js';
import { monthly } from './monthly.js';
import './trend.css';

const unit = 'USD thousands';

/** Both marks select the month where they land, including the end of a trailing window. */
export default function Trend(props: RecipeProps) {
  const { rows, width, height } = props;
  const series = useMemo(() => monthly(rows), [rows]);
  const yTarget = salesGuide(rows, props.guide ?? 'off');
  const title = 'Monthly sales and trailing three-month average in thousands of US dollars';
  const { layer, range } = useSalesLayers(props, 'average');
  const { screen: markScreen, ...actual } = layer('actual');

  return <>
    <VizFrame viewId="sales" warningPlacement="badge" className="recipe-trend" width={width} height={height}
      ariaLabel={title + (yTarget ? ' — ' + yTarget.label + ' for current year' : '')}
      x={{ scale: 'categorical', field: 'label', label: 'Month' }}
      y={{ scale: 'quantitative', label: 'Sales (' + unit + ')', declared: true }} domain={{ ...series.domain, yTarget }}
      layers={[
        { layerId: 'actual', kind: 'bar', render: draw =>
          <VizBar {...draw} {...actual} markScreen={markScreen} ariaLabel="Monthly sales" data={series.bars}
            field="label" label="Month" measure={{ field: 'actual', label: 'Sales', unit }}
            colorOf={() => colors.actual} /> },
        { layerId: 'average', kind: 'line', render: draw =>
          <VizLine {...draw} {...layer('average')} ariaLabel="Trailing three-month average" data={series.average}
            dateField="label" valueField="average" xLabel="Month" yLabel="Three-month average"
            fieldLabels={[{ field: 'average', label: 'Three-month average', unit }]}
            colorOf={() => colors.trend} /> },
      ]} />
    {range && <p role="status">Choose one month at a time to compare its sales with the average.</p>}
  </>;
}
