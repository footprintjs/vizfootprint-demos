import type { NndssMapFrame } from '../../../src/cells.js';

export type Snapshot = { frame: NndssMapFrame; cursor: string | null };
export type Leader = { name: string; count: number; displayed: number; total: number; tied: boolean };

/** A scope belongs to one mounted dashboard. Switching SDKs never rebuilds that dashboard. */
export function mapStore(cursor: () => string | null) {
  const listeners = new Set<() => void>();
  let value: Snapshot | null = null;
  return {
    publish(frame: NndssMapFrame | null) {
      value = frame ? { frame, cursor: frame.position } : null;
      for (const notify of listeners) notify();
    },
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => { listeners.delete(notify); };
    },
    current: () => value,
    matches: (read: Snapshot) => value === read && read.cursor === cursor(),
  };
}
export type MapStore = ReturnType<typeof mapStore>;

/** Mirror this desk's VizMap. Only positive values get coloured, and some
 * reporting areas have no geometry. Do not turn a blank into a measured zero. */
export function mapLeader({ rows, regions }: NndssMapFrame): Leader | null {
  const shapes = new Set(regions);
  if (shapes.size !== regions.length) return null;
  const seen = new Set<string>();
  let displayed = 0;
  let name = '';
  let count = 0;
  let tied = false;
  for (const entry of rows) {
    if (!shapes.has(entry.region)) continue;
    if (seen.has(entry.region) || !Number.isSafeInteger(entry.value)) return null;
    seen.add(entry.region);
    if (entry.value <= 0) continue;
    displayed++;
    if (entry.value > count) {
      name = entry.region;
      count = entry.value;
      tied = false;
    } else if (entry.value === count) tied = true;
  }
  return name ? { name, count, tied, displayed, total: shapes.size } : null;
}

/** Only the mounted map knows which selections reached it. A disease on an
 * unlinked bar is not evidence of the map's subject. */
export function mapSummary(store: MapStore): string {
  const read = store.current();
  if (!read || !store.matches(read) || read.frame.readOnly) return 'Map at turn start unavailable. Do not infer its values from other charts.';
  const leader = mapLeader(read.frame);
  const label = 'Map at turn start · ' + read.frame.disease + ' · reported state cases summed over the displayed weeks.';
  if (!leader) return label + ' No verified leader. Blank areas cannot be counted as zero.';
  return label + ' ' + (leader.tied ? 'Among the joint leaders' : 'Highest displayed') +
    ' is ' + leader.name + ' (' + leader.count + ' cases). ' + leader.displayed + ' of ' + leader.total +
    ' map areas are coloured. Blank areas cannot be counted as zero.';
}
