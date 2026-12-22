/** How large a box is, and the map of step 3 in pixels. In the other steps the chart of the library finds its own places. */
import { networkMap, type NetworkLayout } from 'vizfootprint/analysis';
import { networkOf, networkPicture, type NetworkPicture } from 'vizfootprint/interaction';
import { columns, lines, things } from './shop';

/** The box of one thing, and the size of the text in it. */
export interface Box {
  readonly width: number;
  readonly height: number;
  readonly text: number;
}
export interface Plan {
  readonly box: Box;
  readonly picture: NetworkPicture;
  readonly width: number;
  readonly height: number;
}

const answer = networkOf(things, lines, columns, { directed: true });
if ('rejected' in answer) throw new Error(answer.rejected);
export const network = answer;

/** For a button beside the map: an act names its thing by a mark of a picture, and the places in it are not read. */
export const named = networkPicture(network, things.map(() => ({ x: 0, y: 0, width: 0, height: 0 })));

/** A small room gets small boxes. `em` is 1 until a person asks for larger text, and `rows` is 1 more line in the box. */
export const boxOf = (room: number, em: number, rows: 0 | 1 = 0): Box =>
  ({ width: (room < 732 * em ? 64 : 84) * em, height: (40 + 14 * rows) * em, text: (room < 732 * em ? 12 : 13) * em });

/** The same places as in step 1, for a drawing of your own. */
export function planOf(layout: NetworkLayout, box: Box): Plan {
  const { width, height, text } = box;
  const map = networkMap(layout, { nodes: network.nodes.map(() => ({ width, height })), edges: network.edges, directed: true });
  if ('rejected' in map) throw new Error(map.rejected);
  const margin = 1.5 * text;
  const picture = networkPicture(network, map.places.map((at) => at && { x: at.x + margin, y: at.y + margin, width, height }), { around: true });
  return { box, picture, width: map.width + 2 * margin, height: map.height + 2 * margin };
}
