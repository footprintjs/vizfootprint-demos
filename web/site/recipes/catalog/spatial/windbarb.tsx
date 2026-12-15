import { colors, type Recipe } from '../contract.js';
import { grid, ink } from './map.js';

/** National Weather Service station convention. Input is already in knots. */
export function feathers(knots: number) {
  const units = Math.round(knots / 5);
  return { flags: Math.floor(units / 10), long: Math.floor((units % 10) / 2), short: units % 2 };
}

function Barb({ knots, from }: { knots: number; from: number }) {
  const { flags, long, short } = feathers(knots);
  if (!flags && !long && !short) return <circle r={14} fill="none" stroke={ink} strokeWidth={2} />;
  // At a north wind the shaft goes up and the feathers extend east.
  // A lone half feather is inset from the tip, leaving the tip visible.
  const first = -33 + flags * 10 + (flags || !long ? 5 : 0);
  return (
    <g
      transform={`rotate(${from})`}
      fill={ink}
      stroke={ink}
      strokeWidth={2.3}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M0 0 V-33" />
      {Array.from({ length: flags }, (_, i) => (
        <path key={i} d={`M0 ${-33 + i * 10} h14 l-14 10 Z`} />
      ))}
      {Array.from({ length: long }, (_, i) => (
        <path key={i} d={`M0 ${first + i * 5} l14 -5`} />
      ))}
      {short === 1 && <path d={`M0 ${first + long * 5} l7 -2.5`} />}
    </g>
  );
}

export default {
  title: 'Wind barbs',
  unit: 'knots',
  encoding:
    'Each dot gives an hourly wind speed at the pier. The shaft points toward the source of the wind. Bearings run clockwise from north. A ring indicates calm.',
  edit: 'Raise the noon wind to 55 knots',
  draw({ width, edited }) {
    const reports = [
      [0, 0],
      [5, 300],
      [10, 320],
      [15, 340],
      [edited ? 55 : 25, 0],
      [35, 30],
      [50, 60],
      [65, 100],
      [20, 130],
    ] as const;
    const points = reports.map(([value, from], i) => ({
      label: `${String(8 + i).padStart(2, '0')}:00 UTC` + (value ? ` from ${from}°` : ''),
      value,
      color: colors[1],
      x: (width * ((i % 3) + 0.5)) / 3,
      y: 79 + 102 * Math.floor(i / 3),
    }));
    return {
      points,
      drawing: (
        <g fill={ink} textAnchor="middle" fontSize={13}>
          <text x={width / 2} y={22}>
            Half barb 5 kt · Full barb 10 kt · Flag 50 kt
          </text>
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M14 ${31 + 102 * i} H${width - 14}`} stroke={grid} />
          ))}
          {points.map((p, i) => (
            <g key={p.label} transform={`translate(${p.x} ${p.y})`}>
              <Barb knots={p.value} from={reports[i]![1]} />
              <text y={51}>
                {p.label.slice(0, 5)} · {p.value} kt
              </text>
            </g>
          ))}
        </g>
      ),
      note: 'Times are UTC. Add the flag and barb values on each shaft. These example speeds are all exact multiples of five knots.',
    };
  },
} satisfies Recipe;
