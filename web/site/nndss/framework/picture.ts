import { applyDashboardUpdate, type DashboardSnapshot } from 'vizfootprint-ui/context';
import type { WorkspaceTurn } from 'vizfootprint-studio/workspace';
import { areaAddress } from './compare.js';
import type { Leader } from './map.js';

export function retain(turn: WorkspaceTurn, prior?: DashboardSnapshot) {
  const next = applyDashboardUpdate(prior, turn.packet);
  if (!next || !turn.current()) throw Error('The dashboard changed. Compare again.');
  return next;
}

/** A CDC map exceeds the single-read limit. Each page checks the same complete chart. */
export async function showRegion(turn: WorkspaceTurn, leader: Leader) {
  let after: string | undefined;
  for (let offset = 0; offset < 512; offset += 20) {
    const page = await turn.call('chart_context', { chart: 'c1', offset, limit: 20, ...(after && { after }) });
    if (!page.ok || !Array.isArray(page.marks) || typeof page.snapshot !== 'string') break;
    const match = page.marks.find(r => r.label === leader.name && r.measure === leader.count);
    if (match) {
      const receipt = await turn.call('point_at_mark', { snapshot: page.snapshot, mark: match.mark });
      if (receipt.ok && turn.current()) return;
      break;
    }
    if (page.marks.length < 20) break;
    after = page.snapshot;
  }
  throw Error('The map changed. Compare again.');
}

/** c2 is the second grant in sheet.ts. Compare only a complete page from the current picture. */
export async function showArea(turn: WorkspaceTurn, screen: DashboardSnapshot) {
  const layer = screen.charts.find(c => c.viewId === areaAddress);
  const page = await turn.call('chart_context', { chart: 'c2', offset: 0, limit: 3 });
  const meta = Array.isArray(page.charts) && page.charts[0];
  if (!layer || layer.kind !== 'custom' || layer.omitted || layer.marks !== 3 || !page.ok ||
      !meta || meta.total !== layer.marks || meta.omitted || meta.nextOffset !== null ||
      !Array.isArray(page.marks) || page.marks.length !== layer.marks ||
      typeof page.snapshot !== 'string' || !turn.current()) throw Error('The dashboard is missing the area type chart.');
  const top = Math.max(...page.marks.map(m => m.measure));
  const leaders = page.marks.filter(m => m.measure === top);
  if (leaders.length !== 1) return 'No single leader among the three area types.';
  const leader = leaders[0];
  const result = await turn.call('point_at_mark', { snapshot: page.snapshot, mark: leader.mark });
  if (!result.ok || !turn.current()) throw Error('The dashboard cannot point to that area type. Check the chart is visible.');
  const selected = layer.details?.['selected'];
  return leader.label + ' · ' + top.toLocaleString('en-US') + ' cells' +
    (typeof selected === 'string' ? ' · Selected ' + selected : '');
}
