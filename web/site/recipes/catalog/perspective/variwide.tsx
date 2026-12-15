import { colors, type Recipe } from '../contract.js';
import { ink, muted, upright } from './shared/plot.js';

const recipe: Recipe = {
  title: 'Variable-width columns',
  unit: 't/ha',
  encoding:
    'Width shows hectares planted and height shows tonnes of grain per hectare. Each rectangle’s area represents tonnes harvested.',
  edit: 'Raise Hill yield by 2 t/ha',
  draw({ width, edited }) {
    const fields = [
      { label: 'East', hectares: 4, value: 6 },
      { label: 'Hill', hectares: 6, value: edited ? 7 : 5 },
      { label: 'Lake', hectares: 3, value: 8 },
      { label: 'West', hectares: 5, value: 4 },
    ];
    const { left, span, baseline, y, grid } = upright(width, 'Yield (t/ha)', 10);
    const area = fields.reduce((sum, field) => sum + field.hectares, 0);
    const total = fields.reduce((sum, field) => sum + field.hectares * field.value, 0);
    let start = left;
    const blocks = fields.map((field) => {
      const breadth = (span * field.hectares) / area;
      const block = { ...field, start, breadth };
      start += breadth;
      return block;
    });
    const points = blocks.map(({ label, value, start, breadth, hectares }, i) => ({
      label: `${label} (${hectares} ha)`,
      value,
      x: start + breadth / 2,
      y: y(value),
      color: colors[i]!,
    }));
    const drawing = (
      <g textAnchor="middle" fill={ink} fontSize={14}>
        {grid}
        {blocks.map(({ label, start, breadth, value, hectares }, i) => {
          const p = points[i]!;
          return (
            <g key={label}>
              <rect x={start} y={p.y} width={breadth} height={baseline - p.y} fill={p.color} />
              <text x={p.x} y={p.y - 15} fontWeight={600} stroke="white" strokeWidth={4} paintOrder="stroke">
                {value}
              </text>
              <text x={p.x} y={baseline + 23} fontWeight={600}>
                {label}
              </text>
              <text x={p.x} y={baseline + 43} fill={muted} fontSize={13}>
                {hectares} ha
              </text>
            </g>
          );
        })}
      </g>
    );
    return {
      drawing,
      points,
      note: `Total harvest is ${total} tonnes across ${area} hectares. Dots report yield per hectare.`,
    };
  },
};
export default recipe;
