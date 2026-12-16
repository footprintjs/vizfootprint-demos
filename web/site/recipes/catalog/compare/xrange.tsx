import { colors, type Point, type Recipe } from '../contract.js';
import { scale } from './axis.js';

export default {
  title: 'Time intervals',
  unit: 'hour (UTC)',
  encoding: 'Start and end hours on the same day. Each task has its own row. A vertical pair indicates zero duration.',
  edit: 'Extend import by one hour',
  draw({ width, edited }) {
    const x = scale(9, 17, 80, width - 24);
    const rows = [
      { name: 'Import', a: 9, b: edited ? 13 : 12 },
      { name: 'Review', a: 12, b: 14 },
      { name: 'Verify', a: 13, b: 16 },
      { name: 'Publish', a: 17, b: 17 },
    ];
    const points: Point[] = [];
    const marks = rows.map(({ name, a, b }, i) => {
      const y = 67 + i * 67,
        color = colors[i]!,
        dy = a === b ? 16 : 0;
      points.push(
        { label: name + ' start', value: a, x: x(a), y: y - dy, color },
        { label: name + ' end', value: b, x: x(b), y: y + dy, color },
      );
      return (
        <g key={name}>
          <text x={5} y={y + 5} fontWeight={600}>
            {name}
          </text>
          {dy ? (
            <line x1={x(a)} x2={x(a)} y1={y - dy} y2={y + dy} stroke={color} strokeWidth={2} />
          ) : (
            <rect
              x={x(a)}
              y={y - 13}
              height={26}
              width={x(b) - x(a)}
              rx={5}
              fill={color}
              fillOpacity=".22"
              stroke={color}
            />
          )}
        </g>
      );
    });
    return {
      points,
      drawing: (
        <>
          <text x={5} y={24}>
            UTC
          </text>
          {[9, 11, 13, 15, 17].map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={38} y2={310} stroke="#e1dcf2" strokeDasharray="4 4" />
              <text x={x(t)} y={24} textAnchor="middle">
                {String(t).padStart(2, '0')}:00
              </text>
            </g>
          ))}
          {marks}
        </>
      ),
      note: edited
        ? 'Import and review overlap for one hour. Publish is instantaneous.'
        : 'Review starts as import ends. Publish starts and ends at 17:00 UTC.',
    };
  },
} satisfies Recipe;
