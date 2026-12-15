import type { Recipe } from '../contract.js';
import { ink, marks, nodes, polar, ring, total, type Link } from './geometry.js';

export default {
  title: 'Dependency wheel',
  unit: 'joint projects',
  encoding:
    'Each ribbon joins two teams. Its end widths show their joint project count. The rim shows the total for each team.',
  edit: 'Add 6 Copy and Web projects',
  draw({ width, height, edited }) {
    const links = [
      { from: 'Copy', to: 'Art', value: 17 },
      { from: 'Art', to: 'Web', value: 22 },
      { from: 'Web', to: 'Print', value: 18 },
      { from: 'Print', to: 'Copy', value: 20 },
      { from: 'Copy', to: 'Web', value: edited ? 18 : 12 },
    ];
    const teams = nodes(['Copy', 'Art', 'Web', 'Print'], links);
    const cx = width / 2,
      cy = height / 2,
      radius = 94;
    const gap = 0.045;
    const scale = (2 * Math.PI - teams.length * gap) / total(teams);
    let angle = (-teams[0]!.value * scale) / 2;
    const rims = teams.map(({ label, value, color, edges }, i) => {
      const start = angle,
        end = start + value * scale,
        mid = (start + end) / 2;
      angle = end + gap;
      // Reverse the order around the far rim so adjacent ribbons meet without crossing.
      const distance = (link: Link) =>
        (teams.findIndex((team) => team !== teams[i] && team.edges.includes(link)) - i + teams.length) % teams.length;
      let cursor = start;
      const ports = edges
        .sort((a, b) => distance(b) - distance(a))
        .map((link) => {
          const begin = cursor;
          cursor += scale * link.value;
          return { link, start: begin, end: cursor };
        });
      return {
        label,
        value,
        color,
        ports,
        ...polar(cx, cy, radius + 12, mid),
        text: polar(cx, cy, 146, mid),
        path: ring(cx, cy, radius, radius + 24, start, end),
      };
    });
    const at = (theta: number) => {
      const { x, y } = polar(cx, cy, radius, theta);
      return `${x} ${y}`;
    };
    const ribbons = links.map((link) => {
      const [a, b] = rims.flatMap((rim) => rim.ports).filter((port) => port.link === link);
      const path = `M${at(a!.start)} A${radius} ${radius} 0 0 1 ${at(a!.end)} Q${cx} ${cy} ${at(b!.start)}
        A${radius} ${radius} 0 0 1 ${at(b!.end)} Q${cx} ${cy} ${at(a!.start)} Z`;
      // Average the two quadratic edges at their midpoints to stay inside the ribbon.
      const endpoints = [a!.start, a!.end, b!.start, b!.end].map((theta) => polar(cx, cy, radius, theta));
      const centre = (axis: 'x' | 'y') => endpoints.reduce((sum, p) => sum + p[axis], 0) / 8;
      return {
        label: `${link.from} and ${link.to}`,
        value: link.value,
        path,
        color: teams.find((team) => team.label === link.from)!.color,
        x: cx / 2 + centre('x'),
        y: cy / 2 + centre('y'),
      };
    });
    return {
      points: marks([...rims, ...ribbons]),
      note: `The ${total(links)} projects each involve two teams. Count ribbons once to avoid double counting.`,
      drawing: (
        <g textAnchor="middle" fill={ink} fontSize={14} fontWeight={600}>
          {ribbons.map(({ label, color, path }) => (
            <path key={label} d={path} fill={color} fillOpacity={0.36} stroke={color} strokeOpacity={0.6} />
          ))}
          {ribbons.map(({ label, value, x, y }) => (
            <text key={label} x={x} y={y + (y < cy - 10 ? -14 : 23)} stroke="white" strokeWidth={3} paintOrder="stroke">
              {value}
            </text>
          ))}
          {rims.map(({ label, value, text, path, color }) => (
            <g key={label}>
              <path d={path} fill={color} />
              <text x={text.x} y={text.y - 4}>
                {label}
              </text>
              <text x={text.x} y={text.y + 14} fill={color}>
                {value}
              </text>
            </g>
          ))}
        </g>
      ),
    };
  },
} satisfies Recipe;
