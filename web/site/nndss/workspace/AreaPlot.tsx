import { useLayoutEffect } from 'react';
import { Plot, Layer, Bar, Stem, Dot, Rule, Glyph } from 'vizfootprint-ui/compose';
import type { WorkspaceSheetAssistant } from 'vizfootprint-studio/workspace';
import type { AreaPlotInput } from '../../../src/cells.js';
import { areaAddress, type AreaChart } from '../framework/compare.js';

interface Props extends AreaPlotInput {
  assistant: WorkspaceSheetAssistant;
  chart: AreaChart;
}

/** The desk supplies one row per area type. The guide adds no measured mark. */
function reference(chart: AreaChart, counts: number[]) {
  if (counts.length === 0 || chart === 'kinds-dot') return;
  if (chart === 'kinds-bar') {
    const mean = counts.reduce((sum, n) => sum + n, 0) / counts.length;
    return { value: +mean.toFixed(2), label: Number.isInteger(mean) ? 'Mean' : 'Mean ≈' };
  }
  const sorted = [...counts].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  return { value, label: 'Median' };
}

/** Count CDC reporting cells, including explicit silences. These are not case totals. */
export default function AreaPlot({ width, height, rows, assistant, chart, selected, onSelect }: Props) {
  useLayoutEffect(() => {
    assistant.resume(areaAddress);
    return () => assistant.suspend(areaAddress);
  }, [assistant]);
  const data = rows.map(({ category, count }) => ({ kind: category, cells: count }));
  const values = data.map(row => row.cells);
  const guide = reference(chart, values);
  // Leave room for the desk's clear button, even before a selection.
  const paddingTop = height >= 138 ? 12 : 0;
  const paddingLeft = !paddingTop && width >= 236 ? 56 : 0;
  return (
    <div style={{ paddingTop, paddingLeft }}>
      <Plot id="kinds" title="CDC cells by area type" keyField="kind" width={width - paddingLeft}
        height={height - paddingTop} data={data} screen={assistant.marks}>
        <Layer id="counts" category="kind" value="cells" unit="cells" selectedKey={selected} onSelect={onSelect}>
          {chart === 'kinds-bar' ? <Bar /> : <Stem />}
          {chart === 'kinds-dot' && <Dot />}
          {chart === 'kinds-diamond' && <Glyph name="diamond">{({ selected }) =>
            <path d="M0 -7 7 0 0 7 -7 0Z" fill="currentColor" stroke="currentColor" strokeWidth={selected ? 2 : 0}/>
          }</Glyph>}
        </Layer>
        {guide && <Rule {...guide} />}
      </Plot>
    </div>
  );
}
