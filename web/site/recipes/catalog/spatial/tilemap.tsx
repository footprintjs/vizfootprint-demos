import { colors, type Point, type Recipe } from '../contract.js';
import { ink, sea, Swatches } from './map.js';

const districts = [
  [
    ['Fort', 23],
    ['Mill', 17],
    ['Hill', 43],
    ['Reef', 32],
  ],
  [
    ['Cliff', 35],
    ['Park', 45],
    ['Elm', 18],
    ['Oak', 38],
    ['Bay', 27],
  ],
  [
    ['Lake', 8],
    ['Dock', 54],
    ['Pier', 45],
    ['Sand', 16],
  ],
  [
    ['Cove', 16],
    ['Port', 38],
    ['Cape', 9],
  ],
] as const;

export default {
  title: 'Tile map',
  unit: 'rides',
  encoding:
    'Equal hexagons stand for waterfront districts. The number and color show the total ferry rides that started in each district.',
  edit: 'Add 24 rides in Elm',
  draw({ width, edited }) {
    const radius = Math.min((width - 20) / (Math.sqrt(3) * 5), 43);
    const step = Math.sqrt(3) * radius;
    const hex = Array.from({ length: 6 }, (_, i) => {
      const angle = (i * Math.PI) / 3;
      return `${radius * Math.sin(angle)},${radius * Math.cos(angle)}`;
    }).join(' ');
    const points: Point[] = [];
    const cells = districts.map((row, i) =>
      row.map(([label, rides], j) => {
        const value = label === 'Elm' && edited ? rides + 24 : rides;
        const bucket = Math.floor(value / 10);
        const x = width / 2 + step * (j - (row.length - 1) / 2);
        const y = 193 + (i - 1.5) * radius * 1.5;
        points.push({ label, value, x: x - 12, y: y + 10, color: colors[0] });
        return (
          <g key={label} transform={`translate(${x} ${y})`} fill={bucket >= 4 ? 'white' : ink}>
            <polygon points={hex} fill={sea[bucket]} stroke="white" strokeWidth={3} />
            <text y={-6}>{label}</text>
            <text x={8} y={15} fontWeight={700}>
              {value}
            </text>
          </g>
        );
      }),
    );
    return {
      points,
      drawing: (
        <>
          <Swatches width={width} title="Rides" labels={['0', '10', '20', '30', '40', '50']} />
          <g fontSize={14} textAnchor="middle">
            {cells}
          </g>
        </>
      ),
      note: 'Tiles preserve approximate neighborhood positions. The key gives the lowest count in each color band.',
    };
  },
} satisfies Recipe;
