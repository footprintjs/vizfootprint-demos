import { colors, type Point, type Recipe } from '../contract.js';
import { grid, scale } from './axis.js';

type Mode = 'stream' | 'signed' | 'percent';
const periods = ['Jan', 'Feb', 'Mar', 'Apr'];
const names = ['Search', 'Social', 'Email'];

export function bands(values: readonly number[], mode: Mode) {
  const total = values.reduce((a, b) => a + b, 0);
  let high = mode === 'stream' ? -total / 2 : 0,
    low = 0;
  return values.map((raw) => {
    const value = mode === 'percent' ? (raw * 100) / total : raw;
    const start = value < 0 ? low : high;
    const end = start + value;
    if (value < 0) low = end;
    else high = end;
    return { start, end, value };
  });
}

export function stacked(mode: Mode): Recipe['draw'] {
  return ({ width, edited }) => {
    const stream = mode === 'stream',
      signed = mode === 'signed';
    const values = [
      [24, 18, 20],
      [19, edited ? 30 : 21, 28],
      [30, 28, 18],
      [23, 15, 24],
    ];
    const rows = values.map((v, i) =>
      bands(signed ? v.map((n, j) => (j === 1 || (i === 2 && j === 2) ? -n : n)) : v, mode),
    );
    const left = mode === 'percent' ? 52 : 40,
      step = (width - left - 10) / 4;
    const x = (i: number) => left + (i + 0.5) * step;
    const y = signed ? scale(-50, 60, 297, 48) : stream ? scale(-45, 45, 297, 48) : scale(0, 100, 297, 48);
    const ticks = signed ? [-40, -20, 0, 20, 40, 60] : [0, 25, 50, 75, 100];
    const points: Point[] = [];
    const layers = names.map((name, j) => {
      const color = colors[j]!;
      const series = rows.map((row, i) => {
        const { start, end, value } = row[j]!;
        points.push({
          label: periods[i] + ' ' + name,
          value: Math.round(value * 10) / 10,
          x: x(i),
          y: y((start + end) / 2),
          color,
        });
        return { x: x(i), a: y(start), b: y(end) };
      });
      const outline = [...series.map((p) => p.x + ',' + p.a), ...series.map((p) => p.x + ',' + p.b).reverse()];
      return (
        <g key={name}>
          <g transform={`translate(${(width / 3) * j + 9} 18)`}>
            <rect y={-10} width={12} height={12} rx={2} fill={color} />
            <text x={19}>{name}</text>
          </g>
          <g fill={color} fillOpacity=".56" stroke={color}>
            {stream ? (
              <polygon points={outline.join(' ')} />
            ) : (
              series.map(({ x, a, b }, i) => (
                <rect key={i} x={x - 0.34 * step} y={Math.min(a, b)} width={0.68 * step} height={Math.abs(a - b)} />
              ))
            )}
          </g>
        </g>
      );
    });
    return {
      points,
      drawing: (
        <>
          {!stream && grid(ticks, y, left, width - 10, signed ? '' : '%')}
          {layers}
          {periods.map((text, i) => (
            <text key={text} x={x(i)} y={325} textAnchor="middle">
              {text}
            </text>
          ))}
        </>
      ),
      note: stream
        ? 'Each dot reports a monthly observation. Thickness encodes visits. The centered baseline moves with the total.'
        : signed
          ? 'Gains stack above zero. Losses stack below it. Each mark reports a signed change.'
          : 'Each column totals 100% before rounding. The edit changes all three February shares.',
    };
  };
}
