import type { Draw } from './contract.js';
import { salesPlot } from './salesPlot.js';

// Days are equally spaced. At a turn or a plateau the tangent is horizontal.
// Otherwise use the gentler slope so both controls stay between adjacent days.
function tangent(before: number, after: number) {
  return before * after <= 0 ? 0 : Math.sign(before) * Math.min(Math.abs(before), Math.abs(after));
}

function spline(points: ReturnType<typeof salesPlot>['points']) {
  const steps = points.slice(1).map(({ y }, i) => y - points[i]!.y);
  const interior = steps.slice(1).map((step, i) => tangent(steps[i]!, step));
  const slopes = [steps[0]!, ...interior, steps.at(-1)!];
  let path = `M${points[0]!.x} ${points[0]!.y}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!, b = points[i]!;
    const dx = (b.x - a.x) / 3;
    path += ` C${a.x + dx} ${a.y + slopes[i - 1]! / 3} ${b.x - dx} ${b.y - slopes[i]! / 3} ${b.x} ${b.y}`;
  }
  return path;
}

export function Smooth({ area, ...props }: Draw & { area: boolean }) {
  const { axes, baseline, points, markers } = salesPlot(props);
  const line = spline(points);
  return <>
    {axes}
    {area && <path d={`${line} V${baseline} H${points[0]!.x} Z`} fill="#3454c5" fillOpacity={.12} pointerEvents="none"/>}
    <path d={line} fill="none" stroke="#3454c5" strokeWidth={2.75} pointerEvents="none"/>
    {markers}
  </>;
}
