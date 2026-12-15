import { colors, type Recipe } from '../contract.js';
import { ink, polar, total } from './geometry.js';

export default {
  title: 'Packed bubble',
  unit: 'plays',
  encoding:
    'Each bubble is a music genre. Its area counts plays. Positions leave space around every bubble and carry no additional measure.',
  edit: 'Add 63 Folk plays',
  draw({ width, height, edited }) {
    const music = [
      { label: 'Rock', value: 144 },
      { label: 'Jazz', value: 121 },
      { label: 'Folk', value: edited ? 144 : 81 },
      { label: 'Pop', value: 100 },
      { label: 'Soul', value: 121 },
      { label: 'House', value: 100 },
      { label: 'Latin', value: 81 },
    ];
    // Six neighbours spaced 60° apart fit when none is larger than the centre.
    const root = Math.sqrt(music[0]!.value);
    const circles = music.map(({ value, label }, i) => {
      const r = Math.sqrt(value);
      const angle = ((i - 1) * Math.PI) / 3;
      return { label, value, r, color: colors[i % colors.length]!, ...polar(0, 0, i ? root + r + 1 : 0, angle) };
    });
    const halfW = Math.max(...circles.map((c) => Math.abs(c.x) + c.r));
    const halfH = Math.max(...circles.map((c) => Math.abs(c.y) + c.r));
    const scale = Math.min((width / 2 - 10) / halfW, (height / 2 - 10) / halfH);
    const bubbles = circles.map(({ x, y, r, ...item }) => ({
      ...item,
      x: width / 2 + x * scale,
      y: height / 2 + y * scale,
      r: r * scale,
    }));
    return {
      points: bubbles.map(({ label, value, color, x, y }) => ({ label, value, color, x: x - 15, y: y + 11 })),
      note: `Each of the ${total(bubbles)} plays belongs to one genre. Equal counts have equal areas.`,
      drawing: (
        <g textAnchor="middle" fill={ink} fontSize={14} fontWeight={600}>
          {bubbles.map(({ label, value, color, x, y, r }) => (
            <g key={label}>
              <circle cx={x} cy={y} r={r} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={2} />
              <text x={x} y={y - 6}>
                {label}
              </text>
              <text x={x + 10} y={y + 16}>
                {value}
              </text>
            </g>
          ))}
        </g>
      ),
    };
  },
} satisfies Recipe;
