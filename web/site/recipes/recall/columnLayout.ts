import type { NetworkLayout } from 'vizfootprint/analysis';

/**
 * A layout of this page's own: a column for each kind of place, from left to right. The longest column stands `apart`,
 * and the others are spread over the same height.
 */
export function columnLayout(columnOf: readonly number[], width: number, apart: number): NetworkLayout {
  const long = Math.max(...columnOf.map((column) => columnOf.filter((one) => one === column).length));
  return {
    name: 'columns',
    place: ({ nodes }) => nodes.map((box, i) => {
      const column = columnOf[i]!, mates = columnOf.filter((one) => one === column).length, before = columnOf.slice(0, i).filter((one) => one === column).length;
      const step = (box.height + apart) * long / mates;
      return { x: box.width / 2 + column * (width - box.width) / Math.max(...columnOf), y: (before + 0.5) * step };
    }),
  };
}
