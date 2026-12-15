import type { ChartDescription, DashboardSnapshot, DashboardUpdate } from 'vizfootprint-ui/context';
import { fitsChartBudget } from '../../../../src/nndss/turn.js';
import { areaAddress } from './compare.js';

/** An encoding can outlive a change of renderer without a new session commit. */
function appearance(chart: ChartDescription) {
  if (chart.kind !== 'custom' || !chart.marks ||
      chart.unavailable || chart.partial) return;
  const { x, y } = chart.channels;
  const direction = x?.scale === 'linear' && y?.scale === 'band' ? 'horizontal'
    : y?.scale === 'linear' && x?.scale === 'band' ? 'vertical' : undefined;
  if (!direction) return;
  const details = chart.details;
  if (details?.['glyph'] === 'bar') return direction + ' bars';
  const glyph = details?.['glyph'];
  if (glyph === 'dot' || glyph === 'diamond') {
    const marks = glyph === 'dot' ? 'dots' : 'diamonds';
    return Number.isFinite(details?.['stem']) ? direction + ' stems ending in ' + marks : marks;
  }
}

interface Comparison {
  readonly cursor: DashboardSnapshot['cursor'];
  readonly shape: string;
}

interface MapObservation {
  readonly cursor: string;
  readonly summary: string;
}

function describe(packet: DashboardUpdate, last?: Comparison, observation?: MapObservation) {
  if (packet.kind !== 'full' || packet.omittedCharts) return { json: JSON.stringify(packet) };
  const area = packet.charts.find(chart => chart.viewId === areaAddress);
  const renderedAs = area && appearance(area);
  if (!renderedAs) return { json: JSON.stringify(packet) };
  const comparison = { cursor: packet.cursor, shape: renderedAs };
  const changed: string[] = [];
  if (last && last.cursor != null && packet.cursor != null && last.cursor !== packet.cursor)
    changed.push('dashboard position');
  if (last && last.shape !== renderedAs) changed.push('mark shape');
  // Keep the host's readout next to the map whose marks it describes.
  const map = observation && packet.cursor === observation.cursor && packet.charts.find(chart =>
    chart.viewId === 'map' && chart.kind === 'map' && !chart.partial && !chart.unavailable && chart.marks);
  const charts = packet.charts.map(chart => {
    if (chart === map) return { ...chart, displayed: observation?.summary };
    if (chart !== area) return chart;
    return { ...chart, renderedAs, ...(changed.length && { changedSincePreviousQuestion: changed }) };
  });
  const json = JSON.stringify({ ...packet, charts });
  return { json, comparison, includesMap: !!map && fitsChartBudget(json) };
}

/** Keep only the prior cursor and rendered shape in this chat. A failed or
 * clipped observation cannot be a basis for a comparison on the next turn. */
export function analystScreen() {
  let last: Comparison | undefined;
  let current = 0;
  return {
    reset() { current++; last = undefined; },
    prepare(packet: DashboardUpdate, observation?: MapObservation) {
      const turn = ++current;
      const frame = describe(packet, last, observation);
      last = undefined;
      return {
        json: frame.json, includesMap: !!frame.includesMap,
        accept() { if (turn === current) last = frame.comparison; },
      };
    },
  };
}
