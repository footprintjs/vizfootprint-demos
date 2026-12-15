import { useLayoutEffect } from 'react';
import { Plot, Layer, Bar, Stem, Dot, Rule } from 'vizfootprint-ui/compose';
import type { WorkspaceSheetAssistant } from 'vizfootprint-studio/workspace';
import type { AreaPlotInput } from '../../../src/cells.js';
import { areaAddress } from '../framework/compare.js';

interface Props extends AreaPlotInput {
  assistant: WorkspaceSheetAssistant;
  bars: boolean;
}

/** Count CDC reporting cells, including explicit silences. These are not case totals. */
export default function AreaPlot({ width, height, rows, assistant, bars, selected, onSelect }: Props) {
  useLayoutEffect(() => {
    assistant.resume(areaAddress);
    return () => assistant.suspend(areaAddress);
  }, [assistant]);
  const data = rows.map(({ category, count }) => ({ kind: category, cells: count }));
  const mean = data.reduce((sum, row) => sum + row.cells, 0) / data.length;
  // Leave room for the desk's clear button, even before a selection.
  const paddingTop = height >= 138 ? 12 : 0;
  const paddingLeft = !paddingTop && width >= 236 ? 56 : 0;
  return (
    <div style={{ paddingTop, paddingLeft }}>
      <Plot id="kinds" title="CDC cells by area type" keyField="kind" width={width - paddingLeft}
        height={height - paddingTop} data={data} screen={assistant.marks}>
        <Layer id="counts" category="kind" value="cells" unit="cells" selectedKey={selected} onSelect={onSelect}>
          {bars ? <Bar /> : <Stem />}
          {!bars && <Dot />}
        </Layer>
        {bars && <Rule value={+mean.toFixed(2)} label={Number.isInteger(mean) ? "Mean" : "Mean ≈"} />}
      </Plot>
    </div>
  );
}
