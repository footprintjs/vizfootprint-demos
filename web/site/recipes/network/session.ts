/** One session for the whole page: what the tables are, what a press does, and what is on the map now. */
import { buildDashboard } from 'vizfootprint/def';
import type { NetworkPicture } from 'vizfootprint/interaction';
import type { ChartEmission } from 'vizfootprint/selection';
import { bindNetwork, type NetworkGesture } from 'vizfootprint/session';
import { selectionForView } from 'vizfootprint/ui/binding';
import { createSessionView, networkMaps, sessionSource, type CommitView, type SessionViewState } from 'vizfootprint/ui';
import { timeTravelOf } from 'vizfootprint/ui/history';
import { columns, ends, faults, lines, places, things, type Fault, type Place } from './shop';

/** The map is one view with two layers, one for each table. */
export const views = { nodes: 'map~things', edges: 'map~lines' } as const;
/** The map of step 4, and its list of faults. It has a pick of its own, because a pick there opens a department. */
export const inside = { nodes: 'inside~places', edges: 'inside~supplies', faults: 'faults~list' } as const;
export type Direction = 'upstream' | 'downstream';

export async function openCafe() {
  const session = buildDashboard({
    meta: { title: 'What supplies what' },
    data: {
      things: { rows: things, key: columns.key }, lines: { rows: lines, key: columns.edgeKey },
      // step 4 has tables of its own: a department is a row there, and no thing in the steps before
      places: { rows: places, key: 'place', levels: ['department'], boxRows: true }, supplies: { rows: lines, key: columns.edgeKey }, faults: { rows: faults },
    },
    defaultTable: 'things',
    actors: { map: { actor: 'user' }, inside: { actor: 'user' }, faults: { actor: 'user' } },
    encodings: [{ viewId: 'map', chartKind: 'network', channels: ['x', 'y'], layers: [
      { layerId: 'things', table: 'things', chartKind: 'point', channels: ['x', 'y'] },
      { layerId: 'lines', table: 'lines', chartKind: 'line', channels: ['x', 'y'] },
    ] }, { viewId: 'inside', chartKind: 'network', channels: ['key'], layers: [
      { layerId: 'places', table: 'places', chartKind: 'network', channels: ['key'] },
      { layerId: 'supplies', table: 'supplies', chartKind: 'network', channels: ['key'] },
    ] }, { viewId: 'faults', chartKind: 'table', channels: ['x'], layers: [{ layerId: 'list', table: 'faults', chartKind: 'table', channels: ['x'] }] }],
    capabilities: [{ viewId: 'map', canProbe: true, encodings: ['point', 'match', 'neighbourhood'] }, { viewId: 'inside', canProbe: true, encodings: ['point', 'match'] }],
    // `end` says which way a line points, so a walk can follow it
    relations: [
      { from: { table: 'lines', column: 'from' }, to: { table: 'things', column: 'thing' }, label: ends.source, end: 'source' },
      { from: { table: 'lines', column: 'to' }, to: { table: 'things', column: 'thing' }, label: ends.target, end: 'target' },
      { from: { table: 'supplies', column: 'from' }, to: { table: 'places', column: 'place' }, label: ends.source, end: 'source' },
      { from: { table: 'supplies', column: 'to' }, to: { table: 'places', column: 'place' }, label: ends.target, end: 'target' },
      { from: { table: 'faults', column: 'place' }, to: { table: 'places', column: 'place' } },
    ],
    // the open faults of each thing, their sum in its department, and the one of the two that a row shows
    analyses: {
      onThing: { builtin: 'rollup', table: 'places', from: 'faults', where: { op: 'eq', args: [{ col: 'state' }, { lit: 'open' }] }, measures: [{ as: 'on_thing', expr: { op: 'count', args: [{ col: 'fault' }] } }] },
      inDepartment: { builtin: 'derive', table: 'places', name: 'in_department', column: { ops: 1, kind: 'aggregate', over: { groupBy: ['department'] }, expr: { op: 'sum', args: [{ col: 'on_thing' }] } } },
      openFaults: { builtin: 'derive', table: 'places', name: 'open_faults', column: { ops: 1, kind: 'row', expr: { op: 'case', args: [{ op: 'eq', args: [{ col: 'place' }, { col: 'department' }] }, { col: 'in_department' }, { col: 'on_thing' }] } } },
    },
    // a walk is recorded on the lines, and the things on it light up too
    links: [{ source: views.edges, kind: 'neighbourhood', target: views.nodes, response: 'highlight' }],
  }).createSession({ as: 'user' });

  for (const id of ['onThing', 'inDepartment', 'openFaults']) {
    const { gap } = await session.declareAnalysis(id, { table: 'places', as: 'system' });
    if (gap) throw new Error(gap.detail);
  }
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

  const counted = await session.viewQuery({ viewId: null, table: 'places', limit: places.length });
  if (!counted.ok) throw new Error(counted.rejected);
  return {
    view, act, voice: { things: voice(views.nodes), lines: voice(views.edges) },
    /** Which map of step 4 is open. */
    maps: networkMaps(session, view, { views: inside }),
    /** The rows of that map, each with its number of open faults. */
    places: counted.rows as readonly (Place & { readonly open_faults: number })[],
    /** The open faults of what is picked in step 4. */
    async openFaults(): Promise<readonly Fault[]> {
      const answer = await session.viewQuery({ viewId: inside.faults });
      if (!answer.ok) throw new Error(answer.rejected);
      return (answer.rows as unknown as readonly Fault[]).filter(({ state }) => state === 'open');
    },
  };
}
export type Cafe = Awaited<ReturnType<typeof openCafe>>;

/** The history as this page shows it. What the page counted before it opened is no step of a person. */
export const travelOf = (state: SessionViewState) => timeTravelOf(state, { skip: ({ family }) => family === 'analysis' });

/** The step before this one that spoke of the same layer, on the way to it. */
export function stepBefore(commits: readonly CommitView[], step: CommitView): CommitView | undefined {
  const parentOf = ({ parent }: CommitView) => commits.find(({ id }) => id === parent);
  let before = parentOf(step);
  while (before && before.viewId !== step.viewId) before = parentOf(before);
  return before;
}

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

/** The two selections of a map as a chart of the library, or a drawing of your own, takes them. */
export const selectionsFor = ({ selections, links, cleared }: SessionViewState, { nodes, edges }: typeof views | typeof inside = views) => ({
  selection: selectionForView(selections, nodes, 'intersect', links, cleared),
  edgeSelection: selectionForView(selections, edges, 'intersect', links, cleared),
});
