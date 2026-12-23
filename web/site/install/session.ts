/** One session for the page: what the tables are, and what a press does. */
import { buildDashboard } from 'vizfootprint/def';
import { createSessionView, createViewLocators, networkMaps, sessionSource } from 'vizfootprint/ui';
import { scriptedAgent } from '../network-page/agent';
import { LEVELS, needs, packages, places } from './packages';

/** The map has two layers, one for each table. */
export const map = { nodes: 'map~places', edges: 'map~needs' } as const;
export const YEARS = 'years~packages';
/** Which end of a line is which, as a person says it. */
export const ends = { source: 'who needs it', target: 'what it needs' } as const;

export function openInstall() {
  const session = buildDashboard({
    meta: { title: 'What comes with one install' },
    data: {
      // a place says what it is inside of. A box has a row of its own, with its size and how many are in it
      places: { rows: places, key: 'place', levels: LEVELS, boxRows: true },
      needs: { rows: needs, key: 'need' },
      packages: { rows: packages, key: 'name' },
    },
    defaultTable: 'packages',
    actors: { map: { actor: 'user', label: 'What comes with it' }, years: { actor: 'user', label: 'Published in' } },
    encodings: [
      { viewId: 'map', chartKind: 'network', channels: ['key'], layers: [
        { layerId: 'places', table: 'places', chartKind: 'network', channels: ['key'] },
        { layerId: 'needs', table: 'needs', chartKind: 'network', channels: ['key'] },
      ] },
      { viewId: 'years', chartKind: 'bar', channels: ['x'], layers: [{ layerId: 'packages', table: 'packages', chartKind: 'bar', channels: ['x'], initial: { x: 'year' } }] },
    ],
    capabilities: [{ viewId: 'map', canProbe: true, encodings: ['point', 'match'] }],
    relations: [
      { from: { table: 'needs', column: 'from' }, to: { table: 'places', column: 'place' }, end: 'source' },
      { from: { table: 'needs', column: 'to' }, to: { table: 'places', column: 'place' }, end: 'target' },
      // so a box that is open counts its own packages, and a year lights the boxes that hold a package of it
      { from: { table: 'packages', column: 'name' }, to: { table: 'places', column: 'place' } },
    ],
  }).createSession({ as: 'user' });

  const view = createSessionView(sessionSource(session), { as: 'user' });
  const locators = createViewLocators([map.nodes, YEARS]);
  return {
    session, view, locators,
    /** Which map is open. */
    maps: networkMaps(session, view, { views: map }),
    agent: scriptedAgent(session, view, ({ viewId, field }) => {
      const locate = locators.get(viewId);
      // on the map a box is pressed by the column it stands for, and a package by its name
      return locate && (viewId === YEARS ? { locate, element: '#years', shows: { x: 'year' }, bands: ['x'] } : { locate, element: '#map', shows: {}, rowField: field });
    }),
  };
}
export type Install = ReturnType<typeof openInstall>;
