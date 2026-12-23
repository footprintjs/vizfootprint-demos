/** The country at a size: where each airport stands, how large its dot is, the lines between them, and the way of one plane. */
import { networkMap, type NetworkLayout } from 'vizfootprint/analysis';
import { autoLayout } from 'vizfootprint/ui/network';
import land from '../../../data/flights/land.json';
import { apart, type Point } from './apart';
import { airports, spots, tally, type Flight } from './flights';

/** The margin the chart keeps around a map, and the least room between two dots: a line of the chart needs some to be seen. */
export const MARGIN = 16;
const GAP = 2.2;
/** The drawing of the country, and how wide it is. */
export const { land: ground, borders } = land;
const [ACROSS] = land.frame as [number, number];

/** How large all things are in the room there is: the country, the letters, and the discs with the numbers. `em` is the size of text a person asked for. */
export function sizesOf(room: number, em: number) {
  const scale = (room - 2 * MARGIN) / ACROSS, text = Math.max(10, Math.min(13, 13 * Math.sqrt(scale))) * em;
  return { scale, text, disc: 0.78 * text };
}

/** The place of an airport in all lists of this page, by its code. */
export const indexOf: ReadonlyMap<string, number> = new Map(airports.map(({ airport }, i) => [airport, i]));
const most = Math.max(...airports.map(({ late }) => late));
/** The area of a dot stands for its late flights. One without any is still there. */
export const radius = (late: number, scale: number): number => Math.max(1.4, 17 * Math.sqrt((scale * late) / most));

/** One line for both ways between two airports with a late flight. */
export const linesOf = (flights: readonly Flight[]) => [...tally(flights, ({ from, to }) => [from, to].sort().join(' '))].map(([pair, late]) => {
  const [source, target] = pair.split(' ') as [string, string];
  return { source, target, sx: 0, sy: 0, tx: 0, ty: 0, row: { pair, late } };
});

/** Where each dot stands at this scale, and how far the chart moved everything to the left and up. */
export function countryAt(scale: number) {
  const radii = airports.map(({ late }) => radius(late, scale)), places = apart(spots.map(({ x, y }) => ({ x: x * scale, y: y * scale })), radii, GAP);
  const layout: NetworkLayout = { name: 'where they are', place: () => places };
  const drawn = networkMap(layout, { nodes: radii.map((r) => ({ width: 2 * r, height: 2 * r })), edges: [], directed: false });
  if ('rejected' in drawn) throw new Error(drawn.rejected);
  const at = drawn.places.map((place) => place!);
  return { radii, at, layout: autoLayout(layout), moved: { x: at[0]!.x - places[0]!.x, y: at[0]!.y - places[0]!.y }, width: drawn.width + 2 * MARGIN, height: drawn.height + 2 * MARGIN };
}

/** The flights of one plane, each with its number, as lines that swing out to one side. A way it flew before swings further out, and none leaves the map. */
export function legsOf(chain: readonly Flight[], { at, width, height }: Pick<ReturnType<typeof countryAt>, 'at' | 'width' | 'height'>, disc: number, em: number) {
  const within = (most: number, n: number) => Math.max(disc - MARGIN, Math.min(most - MARGIN - disc, n)), inside = ({ x, y }: Point): Point => ({ x: within(width, x), y: within(height, y) });
  const flown = new Map<string, number>();
  const legs = chain.map((one, i) => {
    const way = `${one.from} ${one.to}`, times = flown.get(way) ?? 0, [from, to] = [at[indexOf.get(one.from)!]!, at[indexOf.get(one.to)!]!];
    flown.set(way, times + 1);
    const [dx, dy] = [to.x - from.x, to.y - from.y], long = Math.hypot(dx, dy) || 1, by = Math.max(13 * em, 0.13 * long) + times * 22 * em;
    const middle = inside({ x: (from.x + to.x) / 2 + (dy / long) * by, y: (from.y + to.y) / 2 - (dx / long) * by });
    return { one, number: i + 1, middle, line: `M${from.x} ${from.y}Q${2 * middle.x - (from.x + to.x) / 2} ${2 * middle.y - (from.y + to.y) / 2} ${to.x} ${to.y}` };
  });
  // at the edge a number that was pushed out comes back in, and then the others make room for it
  let discs: readonly Point[] = legs.map(({ middle }) => middle);
  for (let turn = 0; turn < 8; turn++) discs = apart(discs, legs.map(() => disc), 1).map(inside);
  return legs.map((leg, i) => ({ ...leg, middle: discs[i]! }));
}
