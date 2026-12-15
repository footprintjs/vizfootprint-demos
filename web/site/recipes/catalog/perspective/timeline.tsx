import { colors, type Recipe } from '../contract.js';
import { ink, muted, rule } from './shared/plot.js';

const recipe: Recipe = {
  title: 'Dispatch timeline',
  unit: 'min',
  encoding: 'Follow one order from receipt to dispatch. Horizontal distance shows elapsed minutes since receipt.',
  edit: 'Delay packing by 10 min',
  draw({ width, edited }) {
    const events = [
      { label: 'Received', value: 0 },
      { label: 'Picked', value: 20 },
      { label: 'Packed', value: edited ? 55 : 45 },
      { label: 'Checked', value: 70 },
      { label: 'Sent', value: 100 },
    ];
    const x = (minutes: number) => 46 + ((width - 92) * minutes) / 100;
    const y = 169;
    const points = events.map((event, i) => ({
      ...event,
      x: x(event.value),
      y,
      color: colors[i]!,
    }));
    const drawing = (
      <g textAnchor="middle">
        <path d={`M${x(0)} ${y} H${x(100)}`} stroke={muted} strokeWidth={2} />
        {Array.from({ length: 21 }, (_, i) => {
          const size = i % 2 === 0 ? 5 : 3;
          return <path key={i} d={`M${x(i * 5)} ${y - size} v${2 * size}`} stroke={muted} />;
        })}
        {points.map(({ x, value, label, color }, i) => {
          const upper = i % 2 === 0;
          const labelY = upper ? 58 : 257;
          return (
            <g key={label}>
              <path d={`M${x} ${y} V${upper ? 99 : 225}`} stroke={rule} strokeWidth={2} />
              <path d={`M${x - 12} ${upper ? 99 : 225} h24`} stroke={color} strokeWidth={3} />
              <text x={x} y={labelY} fill={ink} fontSize={15} fontWeight={600}>
                {label}
              </text>
              <text x={x} y={labelY + 23} fill={muted} fontSize={14}>
                {value} min
              </text>
            </g>
          );
        })}
        <text x={width / 2} y={328} fill={muted} fontSize={13}>
          Each tick spans 5 minutes
        </text>
      </g>
    );
    return {
      drawing,
      points,
      note: `Packing finished ${edited ? 15 : 25} minutes before inspection. Dispatch remained at minute 100.`,
    };
  },
};
export default recipe;
