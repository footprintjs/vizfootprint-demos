import type { Draw } from './contract.js';
import { salesPlot } from './salesPlot.js';

export default function Area(props: Draw) {
  const { axes, baseline, points, markers } = salesPlot(props);
  const line = 'M' + points.map(({ x, y }) => `${x} ${y}`).join(' L');
  const area = `${line} V${baseline} H${points[0]!.x} Z`;
  return <>
    {axes}
    <path d={area} fill="#3454c5" fillOpacity={.12} pointerEvents="none"/>
    <path d={line} fill="none" stroke="#3454c5" strokeWidth={2.75} strokeLinejoin="round" pointerEvents="none"/>
    {markers}
  </>;
}
