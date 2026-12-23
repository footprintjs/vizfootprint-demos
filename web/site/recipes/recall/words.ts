/** What the page says, made from the tables and the record. */
import type { CommitView } from 'vizfootprint/ui';
import { held, type Walk } from '../../network-page/steps';
import { reports, type Place } from './chain';
import { placesOn, suspects, type Found } from './found';

export const listed = (names: readonly string[]): string => names.join(', ').replace(/, ([^,]*)$/, ' and $1');
export const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : one === 'box' ? 'es' : 's'}`;
const namesOf = (all: readonly Place[]) => all.map(({ place }) => place);

const upstream = 'upstream';
export const questionWords = (place: string, derivation: string): string => (derivation === upstream ? `What leads to ${place}?` : `Who gets what ${place} sends?`);

/** One step of the history. */
export function stepWords(step: Pick<CommitView, 'viewId' | 'kind' | 'field' | 'value'>): string {
  const { walk } = held([step], step.viewId!);
  return walk ? questionWords(walk.seed, walk.derivation) : 'Let go';
}

/** The line under the map: the answer to the question on it, and what to press next. */
export function nowWords(walk: Walk | undefined, found: Found): string {
  if (!walk) return `${listed(reports)} have sick guests. Press one of them to see what leads there.`;
  const { seed } = walk, all = placesOn(walk), guilty = suspects(found);
  if (walk.derivation === upstream) {
    if (!all.length) return `Nothing leads to ${seed}. The salad begins there.`;
    const left = reports.filter((report) => !found.has(report));
    if (!reports.includes(seed)) return `${count(all.length, 'place')} lead to ${seed}: ${listed(namesOf(all))}.`;
    if (left.length) return `${count(all.length, 'place')} lead to ${seed}. Now press ${listed(left)}.`;
    return `Only ${listed(namesOf(guilty!))} leads to both ${listed(reports)}. Press it to see who else got its ${guilty![0]!.grows}.`;
  }
  const shops = all.filter(({ kind }) => kind === 'shop');
  if (!shops.length) return `${seed} sends nothing on. The salad is eaten there.`;
  const reaches = `${seed} reaches ${count(shops.length, 'shop')}`;
  if (!guilty?.some(({ place }) => place === seed)) return `${reaches}: ${listed(namesOf(shops))}.`;
  return `${reaches}. ${listed(reports)} know already, so call ${listed(namesOf(shops.filter(({ sick }) => sick === null)))}.`;
}

/** What the chart of the shelves shows: the shops this place reaches, or all of them when nobody asked who gets something. */
export function shelfWords(from: string | undefined, shops: readonly Place[]): string {
  const boxes = (all: readonly Place[]) => count(all.reduce((sum, one) => sum + one.boxes!, 0), 'box');
  if (from !== undefined && !shops.length) return `${from} sends nothing on, so there is no shelf to show.`;
  const shown = `${boxes(shops)} in ${count(shops.length, 'shop')}.`, press = 'A press on a bar asks what leads to that shop.';
  if (from === undefined) return `${shown} Press a field, and only the shops that got something from it stay. ${press}`;
  return `${from} reaches ${shown} ${boxes(shops.filter(({ sick }) => sick === null))} are in shops that do not know yet. ${press}`;
}

/** All that a place says to a person who cannot see its picture. */
export function placeWords({ place, kind, grows, sick, boxes }: Place, found: Found): string {
  const leads = [...found].filter(([, way]) => way.includes(place)).map(([report]) => report);
  return [
    `${place}, a ${kind}`, grows && `it grows ${grows}`, sick !== null && count(sick, 'sick guest'), boxes !== null && `${count(boxes, 'box')} on the shelf`,
    leads.length > 0 && `it leads to ${listed(leads)}`,
  ].filter(Boolean).join(', ');
}
