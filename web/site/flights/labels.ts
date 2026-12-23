/** Which airports get their name on the map, and where: one after another in the order they come, and none over another. */
export interface Dot { readonly name: string; readonly x: number; readonly y: number; readonly r: number }
export interface Label { readonly name: string; readonly x: number; readonly y: number; readonly anchor: 'start' | 'middle' | 'end' }
export interface Box { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number }

export const crosses = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const covers = ({ left, right, top, bottom }: Box, { x, y, r }: Dot) => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom)) < r;
/** Where a name can stand: beside its dot, above or below it, and at its corners. */
const ways = [['start', 1, 0], ['end', -1, 0], ['middle', 0, -1], ['middle', 0, 1], ['start', 0.7, -0.7], ['start', 0.7, 0.7], ['end', -0.7, -0.7], ['end', -0.7, 0.7]] as const;

/** The room a name of the map takes. */
export function boxOf({ name, x, y, anchor }: Label, text: number): Box {
  const wide = name.length * text * 0.56, left = x - { start: 0, middle: wide / 2, end: wide }[anchor];
  return { left, right: left + wide, top: y - text / 2, bottom: y + text / 2 };
}

/** `asked` come first, and may stand on a small dot. The `others` keep clear of every dot one can see. Where there is no room there is no name. */
export function labelsFor(asked: readonly Dot[], others: readonly Dot[], { text, width, taken, most }: {
  /** The size of the letters, the width of the map, what stands on it already, and how many of the others get a name. */
  readonly text: number; readonly width: number; readonly taken: readonly Box[]; readonly most: number;
}): readonly Label[] {
  const large = [...asked, ...others].filter(({ r }) => r > text / 3), full: Box[] = [...taken], labels: Label[] = [];
  for (const [i, dot] of [...asked, ...others].entries()) {
    if (i >= asked.length && labels.length >= asked.length + most) break;
    const { name, x, y, r } = dot, gap = r + 0.3 * text;
    const free = ways.map(([anchor, dx, dy]): Label => ({ name, x: x + dx * gap, y: y + dy * (gap + 0.45 * text), anchor })).find((label) => {
      const box = boxOf(label, text);
      return box.left >= 0 && box.right <= width && !full.some((other) => crosses(box, other)) && (i < asked.length || !large.some((other) => other !== dot && covers(box, other)));
    });
    if (!free) continue;
    full.push(boxOf(free, text));
    labels.push(free);
  }
  return labels;
}
