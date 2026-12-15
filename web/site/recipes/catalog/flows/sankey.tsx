import { colors, type Recipe } from '../contract.js';
import { ink, marks, nodes, total } from './geometry.js';

export default {
  title: 'Sankey',
  unit: 'shipments',
  encoding:
    'Shipments travel from depot to transport mode. Bar height shows the total and ribbon thickness shows the route count.',
  edit: 'Move 10 East shipments from rail to road',
  draw({ width, height, edited }) {
    const shift = edited ? 10 : 0;
    const links = [
      { from: 'East', to: 'Rail', value: 50 - shift },
      { from: 'East', to: 'Road', value: 20 + shift },
      { from: 'West', to: 'Road', value: 30 },
    ];
    const gap = 82;
    const scale = (height - 64 - gap) / total(links);
    const bars = nodes(['East', 'West', 'Rail', 'Road'], links).map((node, i, all) => {
      const top = 44 + (i % 2 ? all[i - 1]!.value * scale + gap : 0);
      const left = i < 2;
      return { ...node, left, top, x: left ? 72 : width - 72, y: top + (node.value * scale) / 2 };
    });

    // Stack each end separately so a ribbon exactly fills its share of both bars.
    const ribbons = links.map((link) => {
      const source = bars.find((bar) => bar.label === link.from)!;
      const target = bars.find((bar) => bar.label === link.to)!;
      const edge = (bar: typeof source) =>
        bar.top + scale * (total(bar.edges.slice(0, bar.edges.indexOf(link))) + link.value / 2);
      const y1 = edge(source),
        y2 = edge(target),
        x = width / 2;
      const half = (link.value * scale) / 2;
      const path = `M${source.x} ${y1 - half} C${x} ${y1 - half} ${x} ${y2 - half} ${target.x} ${y2 - half}
        V${y2 + half} C${x} ${y2 + half} ${x} ${y1 + half} ${source.x} ${y1 + half} Z`;
      return { label: `${link.from} to ${link.to}`, value: link.value, path, x, y: (y1 + y2) / 2, color: source.color };
    });

    return {
      points: marks([...bars, ...ribbons]),
      note: `Both sides total ${total(links)} shipments. Each shipment follows one ribbon.`,
      drawing: (
        <g fill={ink} textAnchor="middle" fontSize={14} fontWeight={600}>
          <text x={57} y={24} fill={colors[0]}>
            Depot
          </text>
          <text x={width - 57} y={24} fill={colors[2]}>
            Mode
          </text>
          {ribbons.map(({ path, label, value, color, x, y }) => (
            <g key={label}>
              <path d={path} fill={color} fillOpacity={0.28} stroke="white" strokeWidth={1.5} />
              <text x={x} y={y - 14} stroke="white" strokeWidth={3} paintOrder="stroke">
                {value}
              </text>
            </g>
          ))}
          {bars.map(({ label, value, color, x, y, top, left }) => (
            <g key={label}>
              <rect x={x - 11} y={top} width={22} height={scale * value} fill={color} rx={3} />
              <text x={left ? 30 : width - 30} y={y - 4}>
                {label}
              </text>
              <text x={left ? 30 : width - 30} y={y + 15} fill={color}>
                {value}
              </text>
            </g>
          ))}
        </g>
      ),
    };
  },
} satisfies Recipe;
