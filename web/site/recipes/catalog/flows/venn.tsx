import { colors, type Recipe } from '../contract.js';
import { ink } from './geometry.js';

// A lens consists of two circular segments. Find the separation for the given
// overlap in area units, then scale the whole diagram uniformly to fit.
function separation(r: number, s: number, overlap: number) {
  let lo = Math.abs(r - s),
    hi = r + s;
  for (let i = 0; i < 50; i++) {
    const d = (lo + hi) / 2;
    const x = (d * d + r * r - s * s) / (2 * d);
    const area = r * r * Math.acos(x / r) + s * s * Math.acos((d - x) / s) - d * Math.sqrt(r * r - x * x);
    if (area > overlap) lo = d;
    else hi = d;
  }
  return (lo + hi) / 2;
}

export default {
  title: 'Venn diagram',
  unit: 'readers',
  encoding:
    'Circle areas count print and web readers. The overlap counts people who read both editions. Each dot counts one distinct region.',
  edit: 'Add print to 12 web readers’ subscriptions',
  draw({ width, height, edited }) {
    const printOnly = 36,
      both = edited ? 40 : 28,
      webOnly = 74 - both;
    const r = Math.sqrt((printOnly + both) / Math.PI);
    const s = Math.sqrt((webOnly + both) / Math.PI);
    const d = separation(r, s, both);
    const scale = Math.min((width - 32) / (r + s + d), (height - 48) / (2 * Math.max(r, s)));
    const left = (width - scale * (r + s + d)) / 2;
    const a = left + scale * r,
      b = a + scale * d,
      cy = height / 2;
    const regions = [
      { label: 'Print only', value: printOnly, x: (left + b - s * scale) / 2, color: colors[0] },
      { label: 'Both', value: both, x: (a + r * scale + b - s * scale) / 2, color: colors[3] },
      { label: 'Web only', value: webOnly, x: (a + r * scale + width - left) / 2, color: colors[1] },
    ];
    return {
      points: regions.map(({ label, value, color, x }) => ({ label, value, color, x: x - 12, y: cy + 10 })),
      note: `${printOnly + both} read print and ${webOnly + both} read online. The three regions total ${printOnly + webOnly + both} distinct readers.`,
      drawing: (
        <g textAnchor="middle" fill={ink} fontSize={14} fontWeight={600}>
          <circle cx={a} cy={cy} r={r * scale} fill={colors[0]} fillOpacity={0.19} stroke={colors[0]} strokeWidth={2} />
          <circle cx={b} cy={cy} r={s * scale} fill={colors[1]} fillOpacity={0.19} stroke={colors[1]} strokeWidth={2} />
          {regions.map(({ label, value, x }) => (
            <g key={label}>
              <text x={x} y={cy - 9}>
                {label}
              </text>
              <text x={x + 9} y={cy + 15}>
                {value}
              </text>
            </g>
          ))}
        </g>
      ),
    };
  },
} satisfies Recipe;
