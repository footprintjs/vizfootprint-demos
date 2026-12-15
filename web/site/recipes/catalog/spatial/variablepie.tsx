import { colors, type Point, type Recipe } from '../contract.js';
import { ink } from './map.js';

export function routes(edited: boolean) {
  const day = [
    { name: 'Fort', riders: 68, minutes: 30 },
    { name: 'Cove', riders: edited ? 74 : 50, minutes: 18 },
    { name: 'Port', riders: 64, minutes: 27 },
    { name: 'Hill', riders: 58, minutes: 22 },
  ];
  const total = day.reduce((sum, d) => sum + d.riders, 0);
  let count = 0;
  return day.map((d) => {
    const start = (Math.PI * 2 * count) / total;
    count += d.riders;
    const end = (Math.PI * 2 * count) / total;
    return { ...d, start, end, radius: 4 * d.minutes };
  });
}

export default {
  title: 'Variable pie',
  unit: 'see label',
  encoding:
    'Slice angle shows each ferry route’s share of riders. Radius shows crossing time. The inner dot gives riders and the outer dot gives minutes.',
  edit: 'Add 24 riders on Cove',
  draw({ width, edited }) {
    const cx = width / 2,
      cy = 175;
    const points: Point[] = [];
    const wedges = routes(edited).map(({ name, riders, minutes, start, end, radius }, i) => {
      const color = colors[i]!;
      const mid = (start + end) / 2;
      const position = (r: number, a = mid) => ({ x: cx + r * Math.sin(a), y: cy - r * Math.cos(a) });
      const a = position(radius, start),
        b = position(radius, end);
      const textX = cx + Math.sign(Math.sin(mid)) * Math.min(143, cx - 73);
      const top = Math.cos(mid) > 0;
      const from = position(radius + 14);
      points.push(
        { label: `${name} (riders)`, value: riders, color, ...position(radius * 0.5) },
        { label: `${name} (minutes)`, value: minutes, color, ...position(radius) },
      );
      return (
        <g key={name}>
          <path
            d={`M${cx} ${cy} L${a.x} ${a.y} A${radius} ${radius} 0 ${end - start > Math.PI ? 1 : 0} 1 ${b.x} ${b.y} Z`}
            fill={color}
            fillOpacity={0.32}
            stroke={color}
            strokeWidth={1.8}
          />
          <path d={`M${from.x} ${from.y} L${textX} ${top ? 46 : 304}`} stroke={color} fill="none" />
          <text x={textX} y={top ? 18 : 319} fontWeight={650}>
            {name}
          </text>
          <text x={textX} y={top ? 36 : 337}>
            {riders} riders · {minutes} min
          </text>
        </g>
      );
    });
    return {
      points,
      drawing: (
        <g textAnchor="middle" fontSize={13} fill={ink}>
          {wedges}
        </g>
      ),
      note: 'Use the angle at the center to compare shares. Slice area also depends on the duration of the crossing.',
    };
  },
} satisfies Recipe;
