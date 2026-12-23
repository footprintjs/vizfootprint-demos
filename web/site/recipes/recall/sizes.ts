/** How large the map is, in pixels. */
export interface Sizes {
  /** One place, and the letters in it. */
  readonly width: number;
  readonly height: number;
  readonly text: number;
  /** The picture stands beside the name, and not above it. */
  readonly beside: boolean;
  /** Between two places of the longest column. */
  readonly apart: number;
  /** From the left side of the first column to the right side of the last one. */
  readonly across: number;
}
/** The margin the chart keeps around a map. */
export const MARGIN = 16;

/** `room` is how wide the page is there. `em` is 1 until a person asks for larger text. */
export function sizesOf(room: number, em: number): Sizes {
  const inside = room - 2 * MARGIN, beside = room >= 800 * em, text = (beside ? 14 : 11) * em;
  // a line needs some way between two columns. A small room takes a little from the places first
  const gap = 1.6 * text, width = beside ? 158 * em : Math.min(66 * em, Math.max(59 * em, (inside - 3 * gap) / 4));
  return { width, height: (beside ? 48 : 54) * em, text, beside, apart: (beside ? 15 : 14) * em, across: Math.max(inside, 4 * width + 3 * gap) };
}
