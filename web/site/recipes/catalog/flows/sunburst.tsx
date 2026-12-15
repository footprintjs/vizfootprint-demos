import type { Recipe } from '../contract.js';
import { ink, polar, ring } from './geometry.js';
import { addPages, guide } from './guide.js';

export default {
  title: 'Sunburst',
  unit: 'pages',
  encoding:
    'The guide sits in the centre. Angle shows the page count of each section in the inner ring and each chapter in the outer ring.',
  edit: addPages,
  draw({ width, height, edited }) {
    const book = guide(edited);
    const cx = width / 2,
      cy = height / 2;
    const angle = (page: number) => (page * 2 * Math.PI) / book.value;
    const slices = [];
    let page = 0;
    for (const section of book.sections) {
      const start = angle(page);
      for (const chapter of section.chapters) {
        const from = angle(page);
        page += chapter.value;
        const to = angle(page);
        slices.push({ ...chapter, ...polar(cx, cy, 131, (from + to) / 2), path: ring(cx, cy, 98, 164, from, to) });
      }
      const end = angle(page);
      slices.push({ ...section, ...polar(cx, cy, 68, (start + end) / 2), path: ring(cx, cy, 38, 98, start, end) });
    }
    const labels = [{ ...book, x: cx, y: cy }, ...slices];
    return {
      points: labels.map(({ label, value, color, x, y }) => ({ label, value, color, x: x - 15, y: y + 10 })),
      note: `Each ring accounts for the same ${book.value} pages. Follow a chapter inward to find its section.`,
      drawing: (
        <g textAnchor="middle" fill={ink} fontSize={14} fontWeight={600}>
          <circle cx={cx} cy={cy} r={37} fill={book.color} fillOpacity={0.2} />
          {slices.map(({ label, color, path }) => (
            <path key={label} d={path} fill={color} fillOpacity={0.24} stroke="white" strokeWidth={3} />
          ))}
          {labels.map(({ label, value, x, y }) => (
            <g key={label}>
              <text x={x} y={y - 6}>
                {label}
              </text>
              <text x={x + 11} y={y + 15}>
                {value}
              </text>
            </g>
          ))}
        </g>
      ),
    };
  },
} satisfies Recipe;
