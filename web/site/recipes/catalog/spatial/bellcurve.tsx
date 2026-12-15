import { colors, type Recipe } from '../contract.js';
import { grid, ink } from './map.js';

const trips = [15, 17, 19, 20, 21, 22, 23, 24, 24, 25, 25, 26, 26, 27, 28, 29, 30, 31, 33, 35];

/** Normal fit using the observed mean and sample standard deviation. */
export function fit(times: readonly number[]) {
  if (times.length < 2) throw new Error('A normal fit needs at least two observations.');
  const mean = times.reduce((sum, time) => sum + time, 0) / times.length;
  const sd = Math.sqrt(times.reduce((sum, time) => sum + (time - mean) ** 2, 0) / (times.length - 1));
  if (!(sd > 0)) throw new Error('Identical crossing times have no spread.');
  const density = (time: number) => (100 * Math.exp(-0.5 * ((time - mean) / sd) ** 2)) / (sd * Math.sqrt(2 * Math.PI));
  return { mean, sd, density };
}

export default {
  title: 'Bell curve',
  unit: '% per minute',
  encoding:
    'Ticks below the axis show individual ferry crossings. The line fits a normal density to their durations. Dots sample that fit every five minutes.',
  edit: 'Add a 40-minute crossing',
  draw({ width, edited }) {
    const times = edited ? [...trips, 40] : trips;
    const { mean, sd, density } = fit(times);
    const x = (minutes: number) => 35 + ((width - 55) * (minutes - 10)) / 30;
    const y = (rate: number) => 263 - rate * 21.5;
    const at = (minutes: number) => `${x(minutes)} ${y(density(minutes))}`;
    const curve = (a: number, b: number) =>
      Array.from({ length: 121 }, (_, i) => at(a + (i * (b - a)) / 120)).join(' L');
    const line = curve(10, 40);
    const steps = [10, 15, 20, 25, 30, 35, 40];
    const points = steps.map((t) => ({
      label: `${t} min`,
      value: Number(density(t).toFixed(2)),
      x: x(t),
      y: y(density(t)),
      color: colors[0],
    }));

    return {
      points,
      drawing: (
        <g fill={ink} fontSize={14}>
          <text x={12} y={23}>
            Density (% per minute)
          </text>
          <text x={width - 12} y={23} textAnchor="end" fontWeight={600}>
            Mean {mean.toFixed(1)} min
          </text>
          {[0, 2, 4, 6, 8, 10].map((t) => (
            <g key={t}>
              <path d={`M35 ${y(t)} H${x(40)}`} stroke={t === 0 ? '#8394ad' : grid} />
              <text x={25} y={y(t) + 5} textAnchor="end">
                {t}
              </text>
            </g>
          ))}
          <path d={`M${line} V263 H35 Z`} fill={colors[0]} fillOpacity={0.1} />
          <path d={`M${curve(mean - sd, mean + sd)} V263 H${x(mean - sd)} Z`} fill={colors[0]} fillOpacity={0.2} />
          <path d={`M${at(mean)} V263`} fill="none" stroke={colors[0]} strokeDasharray="4 4" />
          <path d={`M${line}`} strokeWidth={3} stroke={colors[0]} fill="none" />
          {times.map((t, i) => {
            const row = times.slice(0, i).filter((v) => t === v).length;
            return <path key={i} d={`M${x(t)} ${279 + row * 9} v6`} stroke={colors[1]} strokeWidth={3} />;
          })}
          {steps.map((t) => (
            <text key={t} x={x(t)} y={311} textAnchor="middle">
              {t}
            </text>
          ))}
          <text x={width / 2} y={338} textAnchor="middle">
            Crossing time (minutes)
          </text>
        </g>
      ),
      note: `The darker band extends one sample standard deviation (${sd.toFixed(1)} min) either side of the mean for ${times.length} crossings. The fit continues beyond this window.`,
    };
  },
} satisfies Recipe;
