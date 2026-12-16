import { colors, type Point } from '../contract.js';

export const ink = '#2a292e';
export const total = (items: readonly { value: number }[]) => items.reduce((sum, item) => sum + item.value, 0);

// Keep layout-only fields (SVG paths, adjacency lists, child rows) out of the measurements.
export function marks(items: Point[]) {
  return items.map(({ label, value, x, y, color }) => ({ label, value, x, y, color }));
}

export interface Link {
  from: string;
  to: string;
  value: number;
}

export function nodes(names: string[], links: Link[]) {
  return names.map((label, i) => {
    const edges = links.filter((link) => link.from === label || link.to === label);
    return { label, color: colors[i % colors.length]!, value: total(edges), edges };
  });
}

// SVG angles run clockwise, starting at noon.
export function polar(cx: number, cy: number, r: number, angle: number) {
  return { x: cx + r * Math.sin(angle), y: cy - r * Math.cos(angle) };
}

export function ring(cx: number, cy: number, inner: number, outer: number, start: number, end: number) {
  const at = (r: number, angle: number) => {
    const { x, y } = polar(cx, cy, r, angle);
    return `${x} ${y}`;
  };
  const large = end - start > Math.PI ? 1 : 0;
  return `M${at(outer, start)} A${outer} ${outer} 0 ${large} 1 ${at(outer, end)}
    L${at(inner, end)} A${inner} ${inner} 0 ${large} 0 ${at(inner, start)} Z`;
}
