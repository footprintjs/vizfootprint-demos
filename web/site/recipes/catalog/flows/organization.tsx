import { colors, type Recipe } from '../contract.js';
import { ink, total } from './geometry.js';

export default {
  title: 'Organization chart',
  unit: 'people',
  encoding:
    'Cards name each team lead and group. The count includes the lead and everyone in that reporting line. Connectors show who reports to whom.',
  edit: 'Hire 2 people for Design',
  draw({ width, height, edited }) {
    const groups = [
      {
        name: 'Kai',
        team: 'Product',
        color: colors[0],
        teams: [
          { name: 'Rina', team: 'Design', value: edited ? 7 : 5 },
          { name: 'Sam', team: 'Web', value: 8 },
        ],
      },
      {
        name: 'Luz',
        team: 'Client',
        color: colors[1],
        teams: [
          { name: 'Noor', team: 'Sales', value: 6 },
          { name: 'Max', team: 'Care', value: 4 },
        ],
      },
    ].map((group, i) => ({ ...group, x: (width * (i + 0.5)) / 2, y: height / 2, value: 1 + total(group.teams) }));
    const director = { name: 'Ava', team: 'Director', value: 1 + total(groups), x: width / 2, y: 57, color: colors[3] };
    const leads = groups.flatMap(({ teams, color, x }) =>
      teams.map((team, i) => ({ ...team, x: x + ((i - 0.5) * width) / 4, y: height - 57, color })),
    );
    const cards = [director, ...groups, ...leads];
    const cardWidth = Math.min(width / 4 - 10, 125);
    const parents = [
      { ...director, children: groups },
      ...groups.map((group, i) => ({ ...group, children: leads.slice(i * 2, i * 2 + 2) })),
    ];
    return {
      points: cards.map(({ team, name, value, color, x, y }) => ({
        label: `${team} · ${name}`,
        value,
        color,
        x: x - 11,
        y: y + 21,
      })),
      note: `The director's count covers all ${director.value} people. The team counts overlap with their managers’ totals.`,
      drawing: (
        <g textAnchor="middle" fill={ink} fontSize={14} fontWeight={600}>
          {parents.map(({ team, children, x, y }) => (
            <g key={team} fill="none" stroke="#8293ae" strokeWidth={2}>
              {children.map((child) => (
                <path key={child.team} d={`M${x} ${y + 41} V${(y + child.y) / 2} H${child.x} V${child.y - 41}`} />
              ))}
            </g>
          ))}
          {cards.map(({ name, team, color, value, x, y }) => (
            <g key={team}>
              <rect
                x={x - cardWidth / 2}
                y={y - 41}
                width={cardWidth}
                height={82}
                rx={9}
                fill={color}
                fillOpacity={0.08}
                stroke={color}
                strokeWidth={1.5}
              />
              <text x={x} y={y - 17} fontWeight={700}>
                {name}
              </text>
              <text x={x} y={y + 1} fill={color} fontSize={13}>
                {team}
              </text>
              <text x={x + 9} y={y + 26}>
                {value}
              </text>
            </g>
          ))}
        </g>
      ),
    };
  },
} satisfies Recipe;
