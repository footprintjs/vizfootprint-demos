import { colors, type Recipe } from '../contract.js';
import { ink } from './map.js';

export default {
  title: 'Pictorial',
  unit: '%',
  encoding:
    'Each battery represents a workboat. Fill height shows its charge as a percentage of capacity. The dot marks the top of the fill.',
  edit: 'Charge Heron to 78%',
  draw({ width, edited }) {
    const boats = [
      ['Wren', 86],
      ['Heron', edited ? 78 : 38],
      ['Tern', 64],
      ['Puffin', 21],
    ] as const;
    const y = (charge: number) => 254 - 2 * charge;
    const cellWidth = (width - 55) / boats.length;
    const half = Math.min(45, cellWidth * 0.32);
    const points = boats.map(([label, value], i) => ({
      label,
      value,
      color: colors[1],
      x: 48 + cellWidth * (i + 0.5),
      y: y(value),
    }));
    return {
      points,
      drawing: (
        <g fill={ink} textAnchor="middle">
          {[0, 25, 50, 75, 100].map((t) => (
            <text key={t} x={43} y={y(t) + 5} textAnchor="end" fontSize={13}>
              {t}%
            </text>
          ))}
          {points.map((p) => (
            <g key={p.label} transform={`translate(${p.x} 0)`}>
              <rect x={-half * 0.44} width={half * 0.88} y={35} height={21} rx={4} fill={ink} />
              <rect
                x={-half - 5}
                width={2 * half + 10}
                y={49}
                height={210}
                rx={8}
                fill="white"
                stroke={ink}
                strokeWidth={2}
              />
              <rect x={-half} width={2 * half} y={y(100)} height={200} fill="#eaf2f5" />
              <rect x={-half} width={2 * half} y={p.y} height={y(0) - p.y} fill={p.color} fillOpacity={0.76} />
              {[25, 50, 75].map((v) => (
                <path key={v} d={`M${-half} ${y(v)} H${half}`} stroke="white" strokeWidth={3} />
              ))}
              <text y={289} fontSize={14}>
                {p.label}
              </text>
              <text y={316} fontSize={18} fontWeight={650}>
                {p.value}%
              </text>
            </g>
          ))}
        </g>
      ),
      note: 'The four equal compartments each span 25 percentage points. The terminal above each battery lies outside the scale.',
    };
  },
} satisfies Recipe;
