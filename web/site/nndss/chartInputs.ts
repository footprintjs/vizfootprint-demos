import { keepPredicate, type RenderSelection } from 'vizfootprint-ui';
import { DEFAULT_DISEASE, NETWORK_NODES, type NndssCellRow } from '../../src/cells.js';
import { pickedFrom } from '../../src/derive.js';

/** The map's subject and incoming filters, narrowed to the areas the user picked.
 * Both views of the data sum the same current-week counts. Never add regional
 * roll-ups, a separate city row, or a cumulative figure to those counts. */
export function chartInputs(cells: readonly NndssCellRow[], mapped: ReadonlySet<string>, selection: RenderSelection) {
  const disease = pickedFrom(selection, 'diseases', 'disease',
    pickedFrom(selection, NETWORK_NODES, 'disease', DEFAULT_DISEASE));
  const keep = keepPredicate(selection, { includeSelf: true });
  const byWeek = new Map<string, number>();
  const byArea = new Map<string, number>();
  const seen = new Set<string>();
  let missing = 0;
  for (const cell of cells) {
    const { disease: label, kind, jurisdiction, t, cases } = cell;
    if (label !== disease || kind !== 'state' || !mapped.has(jurisdiction) || !keep(cell)) continue;
    const key = jurisdiction + '/' + t;
    if (seen.has(key)) return { error: 'More than one count for an area and week. No chart was drawn.' } as const;
    seen.add(key);
    if (cases === null) {
      missing++;
      continue;
    }
    byWeek.set(t, (byWeek.get(t) ?? 0) + cases);
    byArea.set(jurisdiction, (byArea.get(jurisdiction) ?? 0) + cases);
  }
  const series = [...byWeek].sort(([a], [b]) => a.localeCompare(b)).map(([time, value]) => ({ time, value }));
  const categories = [...byArea].map(([category, value]) => ({ category, value }));
  return { disease, series, categories, missing };
}
