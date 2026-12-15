import type { Recipe } from '../contract.js';
import { ink, marks } from './geometry.js';
import { addPages, guide } from './guide.js';

export default {
  title: 'Tree graph',
  unit: 'pages',
  encoding:
    'Read from the guide through its sections to individual chapters. Circle area shows page count at each level.',
  edit: addPages,
  draw({ width, height, edited }) {
    const book = guide(edited);
    const root = { ...book, x: 49, y: height / 2 };
    const sections = book.sections.map((section, i) => ({ ...section, x: width / 2, y: ((i + 0.5) * height) / 2 }));
    const branches = sections.flatMap((section) =>
      section.chapters.map((chapter, i) => ({
        source: section,
        target: { ...chapter, x: width - 49, y: section.y + ((i - 0.5) * height) / 4 },
      })),
    );
    const edges = [...sections.map((target) => ({ source: root, target })), ...branches];
    const points = [root, ...edges.map((edge) => edge.target)];
    return {
      points: marks(points),
      note: `The ${book.value} pages appear at every level. Each parent sums its children.`,
      drawing: (
        <g textAnchor="middle" fill={ink} fontSize={14} fontWeight={600}>
          {edges.map(({ source, target }) => {
            const mid = (source.x + target.x) / 2;
            return (
              <path
                key={target.label}
                d={`M${source.x} ${source.y} C${mid} ${source.y} ${mid} ${target.y} ${target.x} ${target.y}`}
                stroke={target.color}
                strokeOpacity={0.6}
                strokeWidth={2}
                fill="none"
              />
            );
          })}
          {points.map(({ label, value, x, y, color }) => {
            const r = 29 * Math.sqrt(value / book.value);
            return (
              <g key={label}>
                <circle cx={x} cy={y} r={r} fill={color} stroke="white" strokeWidth={2} />
                <text x={x} y={y - r - 10}>
                  {label}
                </text>
                <text x={x} y={y + r + 21} fill={color}>
                  {value}
                </text>
              </g>
            );
          })}
        </g>
      ),
    };
  },
} satisfies Recipe;
