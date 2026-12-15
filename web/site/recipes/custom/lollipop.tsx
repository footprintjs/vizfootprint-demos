import type { Draw } from './contract.js';
import { salesPlot } from './salesPlot.js';

export default function Lollipop(props: Draw) {
  const { axes, baseline, points, markers } = salesPlot(props);
  return <>
    {axes}
    {points.map(({ label, x, y, color }) => <line key={label} x1={x} x2={x} y1={baseline} y2={y}
      stroke={color} strokeWidth={4} strokeLinecap="round" strokeOpacity={.78} pointerEvents="none"/>)}
    {markers}
  </>;
}
