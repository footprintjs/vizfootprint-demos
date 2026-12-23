/** One session for the page: what the tables are, and what a press asks. */
import { buildDashboard } from 'vizfootprint/def';
import { networkOf, networkPicture } from 'vizfootprint/interaction';
import { bindNetwork } from 'vizfootprint/session';
import { createSessionView, createViewLocators, sessionSource } from 'vizfootprint/ui';
import { scriptedAgent } from '../../network-page/agent';
import { columns, ends, map, placeOf, places, trips } from './chain';
import { questionWords } from './words';

export type Direction = 'upstream' | 'downstream';

/** The question a press asks: of a shop where its salad comes from, of every other place who gets what it sends. */
export const questionOf = (place: string): Direction => (placeOf(place).kind === 'shop' ? 'upstream' : 'downstream');

const network = networkOf(places, trips, columns, { directed: true });
if ('rejected' in network) throw new Error(network.rejected);
/** An act names its place by a mark of a picture. The spots in this one are not read. */
const named = networkPicture(network, places.map(() => ({ x: 0, y: 0, width: 0, height: 0 })));

export function openRecall() {
  const session = buildDashboard({
    meta: { title: 'Where the salad goes' },
    data: { places: { rows: places, key: columns.key }, trips: { rows: trips, key: columns.edgeKey } },
    defaultTable: 'places',
    actors: { map: { actor: 'user', label: 'Where the salad goes' } },
    encodings: [{ viewId: 'map', chartKind: 'network', channels: ['key'], layers: [
      { layerId: 'places', table: 'places', chartKind: 'network', channels: ['key'] },
      { layerId: 'trips', table: 'trips', chartKind: 'network', channels: ['key'] },
    ] }],
    capabilities: [{ viewId: 'map', canProbe: true, encodings: ['neighbourhood'] }],
    // `end` says which way a line points, so a walk can follow it
    relations: [
      { from: { table: 'trips', column: 'from' }, to: { table: 'places', column: 'place' }, label: ends.source, end: 'source' },
      { from: { table: 'trips', column: 'to' }, to: { table: 'places', column: 'place' }, label: ends.target, end: 'target' },
    ],
    // a walk is recorded on the lines, and the places on it light up too
    links: [{ source: map.edges, kind: 'neighbourhood', target: map.nodes, response: 'highlight' }],
  }).createSession({ as: 'user' });

  const view = createSessionView(sessionSource(session), { as: 'user' });
  const locators = createViewLocators([map.nodes]);
  const act = bindNetwork(session, { views: map, columns });
  const you = { requestedBy: 'user', computedBy: 'user' } as const;
  return {
    session, view, locators,
    /** Asks about one place, as one step. The same question again lets go of the answer. */
    ask: (place: string, derivation: Direction = questionOf(place)) =>
      act({ kind: 'walk', mark: { node: named.nodes.findIndex(({ key }) => key === place) }, walk: { derivation } }, named, you),
    letGo: () => act({ kind: 'clear' }, undefined, you),
    agent: scriptedAgent(session, view, (press) => {
      const locate = locators.get(map.nodes);
      if (!locate || !('seed' in press)) return undefined;
      const place = String(press.seed);
      // the agent presses the place itself, as a person does
      return { gesture: 'press', words: questionWords(place, press.walk.derivation), target: { on: 'chart', element: '#map', locate, question: { kind: 'mark', mark: { by: 'row', id: place } } } };
    }),
  };
}
export type Recall = ReturnType<typeof openRecall>;
