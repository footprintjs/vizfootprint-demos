import { colors, type Recipe } from '../contract.js';
import { bars, captions } from './shared/stages.js';

const recipe: Recipe = {
  title: '3D tier pyramid',
  unit: 'members',
  flatEncoding: 'Horizontal bars show how many of the 200 members belong to each tier.',
  encoding: 'Slice height along the front ridge shows each tier’s share of 200 members. The labels give counts.',
  edit: 'Move 12 Bronze members to Gold',
  draw({ width, edited, flat }) {
    const rows = [
      { label: 'Platinum', value: 24 },
      { label: 'Gold', value: edited ? 52 : 40 },
      { label: 'Silver', value: 56 },
      { label: 'Bronze', value: edited ? 68 : 80 },
    ];
    if (flat) return bars(width, rows, 100, 'members');

    const radius = (width - 154) / 2;
    const cx = 20 + radius;
    // Slices follow the same three projected edges of a square pyramid.
    const left = (f: number) => `${cx - radius * f},${26 + 248 * f}`;
    const front = (f: number) => `${cx - radius * 0.24 * f},${26 + 296 * f}`;
    const right = (f: number) => `${cx + radius * f},${26 + 266 * f}`;
    const total = rows.reduce((sum, row) => sum + row.value, 0);
    let sum = 0;
    const slices = rows.map((row, i) => {
      const start = sum / total;
      sum += row.value;
      return { ...row, start, end: sum / total, color: colors[i]! };
    });
    const points = slices.map(({ label, value, start, end, color }) => {
      const f = (start + end) / 2;
      return { label, value, color, x: cx + radius * f, y: 26 + 266 * f };
    });
    const drawing = (
      <>
        {slices.map(({ start, end, label, color }) => (
          <g key={label}>
            <polygon
              points={[left(start), front(start), right(start), right(end), front(end), left(end)].join(' ')}
              fill={color}
            />
            <polygon
              points={[front(start), right(start), right(end), front(end)].join(' ')}
              fill="#071933"
              opacity={0.3}
            />
            <polyline
              points={[left(end), front(end), right(end)].join(' ')}
              fill="none"
              stroke="white"
              strokeWidth={2}
            />
          </g>
        ))}
        {captions(points, width)}
      </>
    );
    return {
      drawing,
      points,
      note: 'Dots identify slice midpoints on the right edge. Width and depth depend on position only.',
    };
  },
};
export default recipe;
