/** One session for the page: what the tables are, and what a press asks. */
import { buildDashboard } from 'vizfootprint/def';
import { createSessionView, createViewLocators, sessionSource } from 'vizfootprint/ui';
import { scriptedAgent } from '../network-page/agent';
import { held } from '../network-page/steps';
import { airports, flights, handovers } from './flights';
import { questionWords } from './words';

export type Direction = 'upstream' | 'downstream';

/** The airports on the map, the time of day, and the day of one plane. That one has two layers, one for each table. */
export const MAP = 'map~airports', HOURS = 'hours~flights', chain = { nodes: 'chain~flights', edges: 'chain~handovers' } as const;
/** Which end of a line is which, as a person says it. */
export const ends = { source: 'the flight before', target: 'the flight after' } as const;

export function openFlights() {
  const session = buildDashboard({
    meta: { title: 'Why was this flight late?' },
    data: { flights: { rows: flights, key: 'flight' }, handovers: { rows: handovers, key: 'handover' }, airports: { rows: airports, key: 'airport' } },
    defaultTable: 'flights',
    actors: { map: { actor: 'user', label: 'Airports' }, hours: { actor: 'user', label: 'Time of day' }, chain: { actor: 'user', label: 'The day of one plane' } },
    encodings: [
      { viewId: 'map', chartKind: 'network', channels: ['key'], layers: [{ layerId: 'airports', table: 'airports', chartKind: 'network', channels: ['key'] }] },
      { viewId: 'hours', chartKind: 'bar', channels: ['x'], layers: [{ layerId: 'flights', table: 'flights', chartKind: 'bar', channels: ['x'], initial: { x: 'part' } }] },
      { viewId: 'chain', chartKind: 'network', channels: ['key'], layers: [
        { layerId: 'flights', table: 'flights', chartKind: 'network', channels: ['key'] },
        { layerId: 'handovers', table: 'handovers', chartKind: 'network', channels: ['key'] },
      ] },
    ],
    capabilities: [{ viewId: 'chain', canProbe: true, encodings: ['neighbourhood'] }],
    relations: [
      { from: { table: 'flights', column: 'from' }, to: { table: 'airports', column: 'airport' } },
      // `end` says which way the plane flew, so a walk can follow it
      { from: { table: 'handovers', column: 'before' }, to: { table: 'flights', column: 'flight' }, label: ends.source, end: 'source' },
      { from: { table: 'handovers', column: 'after' }, to: { table: 'flights', column: 'flight' }, label: ends.target, end: 'target' },
    ],
  }).createSession({ as: 'user' });

  const view = createSessionView(sessionSource(session), { as: 'user' });
  const locators = createViewLocators([MAP, HOURS]);
  const walk = (seed: string | null, derivation: Direction) => view.emit(chain.edges, { rawValue: seed, encoding: { kind: 'neighbourhood', field: 'before', walk: { derivation } } });
  return {
    session, view, locators,
    /** Asks about one flight, as one step: what came before it, or what came after. */
    ask: (flight: string, derivation: Direction = 'upstream') => walk(flight, derivation),
    letGo: () => walk(null, 'upstream'),
    /** The same as a press on the map. */
    pick: (airport: string | null) => view.emit(MAP, { rawValue: airport, encoding: { kind: 'point', field: 'airport' } }),
    agent: scriptedAgent(session, view, (press) => {
      if ('seed' in press) {
        return press.seed === null
          ? { gesture: 'press', target: { on: 'element', selector: '#again', name: 'the way back to the list' } }
          : { gesture: 'press', words: questionWords(String(press.seed), press.walk.derivation), target: { on: 'element', selector: `[data-flight="${String(press.seed)}"]`, name: 'the flight in the list' } };
      }
      const locate = locators.get(press.viewId);
      return locate && (press.viewId === HOURS ? { locate, element: '#hours', shows: { x: 'part' }, bands: ['x'] } : { locate, element: '#map', shows: {}, rowField: press.field });
    }),
  };
}
export type Flights = ReturnType<typeof openFlights>;

/** What is asked now: about one flight, or about the flights of an airport and of some hours. The last step says which of the two the page shows. */
export function askedNow({ selections, commits, cursor }: ReturnType<Flights['view']['getState']>) {
  const { walk } = held(selections, chain.edges), last = commits.find(({ id }) => id === cursor);
  return {
    walk: last?.viewId === chain.edges ? walk : undefined,
    airport: held(selections, MAP).picked[0] as string | undefined,
    hours: held(selections, HOURS).picked as readonly string[],
  };
}
export type Asked = ReturnType<typeof askedNow>;
