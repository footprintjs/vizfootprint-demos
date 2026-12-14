type Entry = { viewId: string; field: string; kind: string; value: unknown };
type Read = { ok?: boolean; asOf?: string; selectedRowCount?: number; activeSelections?: Entry[];
  since?: { served?: string; requested?: string }; basis?: { asOf?: string } };
export type Context = {
  asOf: string; selectedRowCount: number; activeSelections: Entry[]; delta: boolean;
};

/** Retain only the two flat parts this example requested. A different desk
 * or SDK gets a fresh baseline. A no-op delta can omit both parts. */
export function readContext(raw: Read, previous?: Context): Context {
  const asOf = raw.basis?.asOf;
  const delta = raw.since?.served === 'delta';
  const matches = previous && raw.since?.requested === previous.asOf;
  const base = delta && matches ? previous : undefined;
  const rows = raw.selectedRowCount ?? base?.selectedRowCount;
  const selections = raw.activeSelections ?? base?.activeSelections;
  if (raw.ok !== true || !asOf || (raw.asOf !== undefined && raw.asOf !== asOf) ||
    (delta && !matches) || typeof rows !== 'number' || !Number.isSafeInteger(rows) ||
    rows < 0 || !Array.isArray(selections)) throw Error('The dashboard could not verify this view.');
  return { asOf, selectedRowCount: rows, activeSelections: selections, delta };
}
