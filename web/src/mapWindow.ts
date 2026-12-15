import { filtersHere, keepPredicate, type RenderSelection } from 'vizfootprint-ui';
import type { NndssCellRow } from './cells.js';

/** Derive the saved period from the rows that pass the chart's own link graph.
 * Include weeks without reported values. A gap never stands for a zero. */
export function mapWindow(cells: readonly NndssCellRow[], disease: string, selection: RenderSelection) {
  const keep = keepPredicate(selection);
  const sums = new Map<string, number>();
  const weeks = new Set<string>();
  for (const c of cells) {
    if (c.kind !== 'state' || c.disease !== disease || !keep(c)) continue;
    weeks.add(c.t);
    if (c.cases !== null) sums.set(c.jurisdiction, (sums.get(c.jurisdiction) ?? 0) + c.cases);
  }
  const filters = [...selection.clauses].flatMap(([id, clause]) =>
    id !== selection.selfClauseId && filtersHere(clause) && clause.value != null ? [id] : []);
  return {
    rows: [...sums.entries()].map(([region, value]) => ({ region, value })),
    window: { filters, period: ranges([...weeks].sort()) },
  };
}

function ranges(weeks: string[]) {
  const result: string[] = [];
  for (let end = 0; end < weeks.length; end++) {
    const start = weeks[end]!;
    while (end + 1 < weeks.length && Date.parse(weeks[end + 1]!) - Date.parse(weeks[end]!) === 7 * 86400000) end++;
    result.push(start === weeks[end] ? start : start + ' – ' + weeks[end]);
  }
  return result.join(', ');
}
