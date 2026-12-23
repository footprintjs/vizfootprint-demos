/** What was found out so far, read from the record alone. */
import type { SessionViewState } from 'vizfootprint/ui';
import { held, travelOf, type Walk } from '../../network-page/steps';
import { map, places, reports, type Place } from './chain';

/** The question that is answered on the map now. */
export const walkNow = (state: SessionViewState): Walk | undefined => held(state.selections, map.edges).walk;

/** The places of an answer, without the one that was asked about, in the order of the table. */
export const placesOn = ({ seed, ids }: Walk): readonly Place[] => places.filter(({ place }) => place !== seed && ids.includes(place));

/** For each report that was traced on the way to this step, what leads to it. */
export type Found = ReadonlyMap<string, readonly string[]>;
export function foundBy(state: SessionViewState): Found {
  const found = new Map<string, readonly string[]>();
  for (const { id, ahead } of travelOf(state).explore.bars) {
    if (ahead) break;
    const { walk } = held([state.commits.find((step) => step.id === id)!], map.edges);
    if (walk?.derivation === 'upstream' && reports.includes(walk.seed)) found.set(walk.seed, placesOn(walk).map(({ place }) => place));
  }
  return found;
}
/** To how many of the traced reports this place leads. */
export const leadsTo = (found: Found, place: string): number => [...found.values()].filter((way) => way.includes(place)).length;

/** The places that lead to every report. Nobody knows them before each report was traced. */
export const suspects = (found: Found): readonly Place[] | undefined =>
  (found.size === reports.length ? places.filter(({ place }) => leadsTo(found, place) === reports.length) : undefined);
