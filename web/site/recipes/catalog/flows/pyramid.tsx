import type { Recipe } from '../contract.js';
import { total } from './geometry.js';
import { tiers } from './shared/tiers.js';

export default {
  title: 'Pyramid',
  unit: 'members',
  encoding:
    'Each club member belongs to one skill level. Band area shows the member count. Smaller groups appear nearer the tip.',
  edit: 'Move 4 skilled members to advanced',
  draw({ width, height, edited }) {
    const shift = edited ? 4 : 0;
    const levels = [
      { label: 'Expert', value: 8 },
      { label: 'Advanced', value: 16 + shift },
      { label: 'Skilled', value: 28 - shift },
      { label: 'Beginner', value: 48 },
    ];
    const count = total(levels);
    let seen = 0;
    // Similar triangles scale in area with the square of their height.
    const scene = tiers(
      width,
      levels.map(({ label, value }) => {
        const topRatio = Math.sqrt(seen / count);
        seen += value;
        const bottomRatio = Math.sqrt(seen / count);
        return {
          label,
          value,
          top: 12 + (height - 24) * topRatio,
          bottom: 12 + (height - 24) * bottomRatio,
          topRatio,
          bottomRatio,
        };
      }),
      'middle',
    );
    return {
      ...scene,
      note: `The four areas add up to ${count} members. Compare the areas of the bands.`,
    };
  },
} satisfies Recipe;
