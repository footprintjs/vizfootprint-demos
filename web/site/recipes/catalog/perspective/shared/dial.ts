/** Angles increase clockwise from 3 o’clock in SVG coordinates. */
export function dial(cx: number, cy: number, start: number, sweep: number) {
  function locate(radius: number, value: number) {
    const radians = ((start + (sweep * value) / 100) * Math.PI) / 180;
    return { x: cx + radius * Math.cos(radians), y: cy + radius * Math.sin(radians) };
  }
  function arc(radius: number, from: number, to: number) {
    const a = locate(radius, from);
    const b = locate(radius, to);
    const large = sweep * (to - from) > 18000 ? 1 : 0;
    return `M${a.x} ${a.y} A${radius} ${radius} 0 ${large} 1 ${b.x} ${b.y}`;
  }
  return { locate, arc };
}
