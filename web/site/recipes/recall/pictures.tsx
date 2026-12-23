/** Line pictures of 24 by 24, in the colour of the words beside them. */
import type { Place } from './chain';

const pictures: Readonly<Record<string, string>> = {
  tomatoes: 'M12 7.5C9 5.6 3.5 7 3.5 13.2 3.5 17.7 7 21 12 21s8.5-3.3 8.5-7.8C20.5 7 15 5.6 12 7.5zM12 7.5V3.5M12 7.5C10.8 5.6 9 4.9 7 5.2M12 7.5C13.2 5.6 15 4.9 17 5.2',
  lettuce: 'M12 21c-5 0-8.5-3-8.5-7.2 0-1.9.8-3.3 2-4.1-.2-2.7 1.5-4.5 3.8-4.3C10 4 11 3.3 12 3.3s2 .7 2.7 2.1c2.3-.2 4 1.6 3.8 4.3 1.2.8 2 2.2 2 4.1C20.5 18 17 21 12 21zM12 21V9M12 17.5 8 13.5M12 14.5l3.8-3.8',
  cucumbers: 'M4.9 19.1c-1.9-1.9-1.6-4.7.3-6.6l7.3-7.3c1.9-1.9 4.7-2.2 6.6-.3s1.6 4.7-.3 6.6l-7.3 7.3c-1.9 1.9-4.7 2.2-6.6.3zM8.3 15.7h.01M11 13h.01M13.7 10.3h.01M16 8h.01',
  basil: 'M12 21v-6.5M12 14.5C6.5 14.5 4 11 4 5.5c5.5 0 8 3.5 8 9zM12 17.5c0-4.5 2.5-7.5 8-7.5 0 5-2.5 7.5-8 7.5z',
  kitchen: 'M5 10h14v7.5a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM2.5 13H5M19 13h2.5M9 6.5c-1-1 1-2 0-3M12 6.5c-1-1 1-2 0-3M15 6.5c-1-1 1-2 0-3',
  truck: 'M4.3 17H2V6h12v11H9.7M14 9.5h4l4 4V17h-1.3M15.3 17H14M7 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  shop: 'M4.5 12.5V20.5h15v-8M10 20.5V15h4v5.5M3 9.5 5 4h14l2 5.5M3 9.5a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0z',
};

/** Its middle stands at `x`, `y`. */
export const Picture = ({ of: { grows, kind }, x, y, size }: { readonly of: Place; readonly x: number; readonly y: number; readonly size: number }) =>
  <path className="picture" transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`} d={pictures[grows ?? kind]} />;
