import type { NetworkPicture, PictureEdge, PictureNode } from 'vizfootprint/interaction';

/** What a drawing is given to paint. */
export interface Sheet {
  readonly picture: NetworkPicture;
  readonly width: number;
  readonly height: number;
  /** The size of each box, and of the name in it. */
  readonly box: { readonly width: number; readonly height: number; readonly text: number };
  /** How a box or a line stands now, as class names: `chosen`, `reached`, `faded`, `pointed`, `focused`. */
  readonly look: (mark: PictureNode | PictureEdge) => string;
}
/** One tool: the element it paints on, and one function that paints. */
export interface Drawing {
  readonly element: SVGSVGElement | HTMLCanvasElement;
  readonly paint: (sheet: Sheet) => void;
}
/** A name as the lines it is written in: one word on each. */
export const wordsOf = (name: unknown): string[] => String(name).split(' ');
/** The middle of line `i` of `n`, counted from the middle of the box. */
export const lineAt = (i: number, n: number, text: number): number => (i - (n - 1) / 2) * text * 1.15;
