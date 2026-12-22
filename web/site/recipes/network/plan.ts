/** From places to a map in pixels: the scale, the lines between the boxes, and the size of the whole. */
import { networkOf, networkPicture, type NetworkPicture } from 'vizfootprint/interaction';
import type { Placement } from './places';
import { columns, lines, things } from './shop';

/** The box of one thing, and the size of the text in it. */
export interface Box {
  readonly width: number;
  readonly height: number;
  readonly text: number;
}
/** The least free space between two boxes. */
interface Gap {
  readonly x: number;
  readonly y: number;
}
export interface Plan {
  readonly box: Box;
  readonly picture: NetworkPicture;
  readonly width: number;
  readonly height: number;
  /** The things that begin a row, and what that row is called. */
  readonly rowNames: ReadonlyMap<string, string>;
}

const answer = networkOf(things, lines, columns, { directed: true });
if ('rejected' in answer) throw new Error(answer.rejected);
export const network = answer;

/** The space a name of a row stands off its first box. */
export const ASIDE = 14;

type Points = readonly { readonly x: number; readonly y: number }[];
const least = (points: Points, side: 'x' | 'y', compare: (a: Points[number], b: Points[number]) => boolean) =>
  Math.min(...points.flatMap((a) => points.filter((b) => b !== a && compare(a, b)).map((b) => Math.abs(a[side] - b[side]))));
const level = (a: Points[number], b: Points[number]) => Math.abs(a.y - b.y) < 0.01;

/** Bring the places together, or apart, until the two nearest boxes of a row, and the two nearest rows, stand one gap apart. */
function scaled(places: Points, { width, height }: Box, gap: Gap): Points {
  const across = (width + gap.x) / least(places, 'x', level);
  const down = (height + gap.y) / least(places, 'y', (a, b) => !level(a, b));
  return places.map(({ x, y }) => ({ x: x * across, y: y * down }));
}

function planWith({ place, rowName }: Placement, box: Box, gap: Gap): Plan {
  const { width, height } = box;
  const nodes = network.nodes.map(() => ({ width, height }));
  const places = scaled(place({ things, nodes, edges: network.edges, directed: true }).map((at) => at!), box, gap);
  const pictureOf = (left: number, top: number) =>
    networkPicture(network, places.map(({ x, y }) => ({ x: x - left, y: y - top, width, height })), { around: true });

  const rowNames = new Map<string, string>();
  if (rowName) {
    places.forEach((at, i) => {
      if (!places.some((other) => level(at, other) && other.x < at.x)) rowNames.set(things[i]!.thing, rowName(things[i]!));
    });
  }
  const letters = Math.max(0, ...[...rowNames.values()].flatMap((name) => name.split(' ')).map((word) => word.length));
  const aside = letters && letters * box.text * 0.62 + ASIDE;

  // a line may lead outside the boxes, so the map is measured with its lines
  const first = pictureOf(0, 0);
  const marks = [
    ...first.nodes.flatMap(({ x, y }) => [{ x: x - width / 2 - aside, y: y - height / 2 }, { x: x + width / 2, y: y + height / 2 }]),
    ...first.edges.flatMap(({ points }) => points),
  ];
  const margin = 1.5 * box.text;
  const [left, right] = [Math.min(...marks.map(({ x }) => x)) - margin, Math.max(...marks.map(({ x }) => x)) + margin];
  const [top, bottom] = [Math.min(...marks.map(({ y }) => y)) - margin - (rowName ? 1.5 * box.text : 0), Math.max(...marks.map(({ y }) => y)) + margin];
  return { box, picture: pictureOf(left, top), width: right - left, height: bottom - top, rowNames };
}

const behind = ({ picture }: Plan) => picture.counts.edgesBehindNodes;
const clearest = (plans: readonly Plan[]) => plans.reduce((best, plan) => (behind(plan) < behind(best) ? plan : best));

/**
 * Of the maps that fit the room, the one where the fewest lines run behind a box. Among equals it is the widest, then the
 * least high. A small room gets small boxes and a map to move sideways. `em` is 1 until a person asks for larger text.
 */
export function planOf(placement: Placement, room: number, em: number): Plan {
  const plansOf = (box: Box, across: readonly number[]) => across.flatMap((x) =>
    [34, 44, 54].map((y) => planWith(placement, box, { x: x * em, y: y * em })));
  const fitting = plansOf({ width: 90 * em, height: 40 * em, text: 13 * em }, [54, 42, 30, 20, 14]).filter(({ width }) => width <= room);
  return clearest(fitting.length ? fitting : plansOf({ width: 64 * em, height: 40 * em, text: 12 * em }, [10]));
}
