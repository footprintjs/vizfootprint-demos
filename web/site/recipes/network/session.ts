/** One session for the whole page: what the tables are, what a press does, and what is on the map now. */
import { buildDashboard } from 'vizfootprint/def';
import type { NetworkPicture } from 'vizfootprint/interaction';
import type { ChartEmission } from 'vizfootprint/selection';
import { bindNetwork, type NetworkGesture } from 'vizfootprint/session';
import { selectionForView } from 'vizfootprint/ui/binding';
import { createSessionView, sessionSource, type SessionViewState } from 'vizfootprint/ui';
import { columns, ends, lines, things } from './shop';

/** The map is one view with two layers, one for each table. */
export const views = { nodes: 'map~things', edges: 'map~lines' } as const;
export type Direction = 'upstream' | 'downstream';

export async function openCafe() {
  const session = buildDashboard({
    meta: { title: 'What supplies what' },
    data: { things: { rows: things, key: columns.key }, lines: { rows: lines, key: columns.edgeKey } },
    defaultTable: 'things',
    actors: { map: { actor: 'user' } },
    encodings: [{ viewId: 'map', chartKind: 'network', channels: ['x', 'y'], layers: [
      { layerId: 'things', table: 'things', chartKind: 'point', channels: ['x', 'y'] },
      { layerId: 'lines', table: 'lines', chartKind: 'line', channels: ['x', 'y'] },
    ] }],
    capabilities: [{ viewId: 'map', canProbe: true, encodings: ['point', 'match', 'neighbourhood'] }],
    // `end` says which way a line points, so a walk can follow it
    relations: [
      { from: { table: 'lines', column: 'from' }, to: { table: 'things', column: 'thing' }, label: ends.source, end: 'source' },
      { from: { table: 'lines', column: 'to' }, to: { table: 'things', column: 'thing' }, label: ends.target, end: 'target' },
    ],
    // a walk is recorded on the lines, and the things on it light up too
    links: [{ source: views.edges, kind: 'neighbourhood', target: views.nodes, response: 'highlight' }],
  }).createSession({ as: 'user' });

  // the first step is the page's own, so there is something to look at and a place to go back to
  const opening = await session.dispatch({
    verb: 'select', viewId: views.nodes, field: columns.key, value: 'Water filter',
    cause: { requestedBy: 'system', computedBy: 'system', intent: 'Open with one thing picked' },
  }, { as: 'system' });
  if (!opening.ok) throw new Error(opening.rejection.detail);

  const view = createSessionView(sessionSource(session), { as: 'user' });
  await view.refresh();

  const bound = bindNetwork(session, { views, columns });
  const act = (gesture: NetworkGesture, picture?: NetworkPicture) => bound(gesture, picture, { requestedBy: 'user', computedBy: 'user' });

  /**
   * What the library's chart sends. When it lets go of both layers it sends one emission for each, in the same moment.
   * On this page a press is always one step, so those two become one act.
   */
  let sent: { readonly address: string; readonly emission: ChartEmission }[] = [];
  const voice = (address: string) => (emission: ChartEmission) => {
    sent.push({ address, emission });
    if (sent.length > 1) return;
    queueMicrotask(async () => {
      const all = sent;
      sent = [];
      if (all.length > 1 && all.every((one) => one.emission.rawValue === null)) void act({ kind: 'clear' });
      else for (const one of all) await view.emit(one.address, one.emission);
    });
  };
  return { view, act, voice: { things: voice(views.nodes), lines: voice(views.edges) } };
}
export type Cafe = Awaited<ReturnType<typeof openCafe>>;

export interface Walk {
  readonly seed: string;
  readonly derivation: string;
  readonly ids: readonly string[];
}
/** What a selection holds on one layer: keys picked by hand, or a walk. */
export function held(selections: SessionViewState['selections'], address: string): { readonly picked: readonly unknown[]; readonly walk?: Walk } {
  const now = selections.find(({ viewId }) => viewId === address);
  if (!now || now.value === null) return { picked: [] };
  if (now.kind === 'neighbourhood') return { picked: [], walk: now.value as Walk };
  return { picked: now.kind === 'match' ? (now.value as { values: readonly unknown[] }).values : [now.value] };
}

/** The two selections as a chart of the library, or a drawing of your own, takes them. */
export const selectionsFor = ({ selections, links, cleared }: SessionViewState) => ({
  selection: selectionForView(selections, views.nodes, 'intersect', links, cleared),
  edgeSelection: selectionForView(selections, views.edges, 'intersect', links, cleared),
});
