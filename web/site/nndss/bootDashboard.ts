import type { GeoFeatureCollection } from 'vizfootprint-ui';
import { loadGeoOverHttp, loadNndssOverHttp } from '../../../src/nndss/http.js';
import { nndssRows } from '../../../src/nndss/rows.js';
import { openNndssSurfaceAsync, type NndssSurface } from '../../../src/nndss/session.js';
import type { RowsPayload } from '../../src/App.js';
import { siteBase } from '../boot.js';

/** What the boot produces: a live session, the rows it will draw, the shapes, and the data checks. */
export interface Booted {
  readonly surface: NndssSurface;
  readonly rows: RowsPayload;
  readonly geo: GeoFeatureCollection;
  readonly checks: readonly string[];
}

/**
 * The whole start-up. It is `async` and it is one function on purpose: the
 * order is the contract — the graph has no positions until the layout acts
 * land, and the rows payload is read at the one moment no clause can exist.
 *
 * WHY the cast on the payload: `nndssRows` builds the object the wire carries,
 * and the served cockpit types it on arrival with exactly this cast
 * (`await res.json() as RowsPayload`). Making the same crossing without a wire
 * does not make it a different crossing, and inventing a second typed shape
 * for it would be the second copy this page exists to avoid.
 */
export async function boot(): Promise<Booted> {
  const base = siteBase();
  const [{ tables, graph }, geo] = await Promise.all([loadNndssOverHttp(base), loadGeoOverHttp(base)]);
  const surface = await openNndssSurfaceAsync(tables, graph);
  return { surface, rows: nndssRows(surface) as unknown as RowsPayload, geo: geo as unknown as GeoFeatureCollection, checks: await surface.dashboard.lintData() };
}
