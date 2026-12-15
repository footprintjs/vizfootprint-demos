import type { Recipe } from '../contract.js';
import { tiers } from './shared/tiers.js';

export default {
  title: 'Funnel',
  unit: 'visitors',
  encoding:
    'Read down a single signup cohort. The width at each dot shows how many visitors reached that stage. The last stage has a straight neck.',
  edit: 'Convert 8 more trials to paid',
  draw({ width, height, edited }) {
    const stages = [
      { label: 'Visited', value: 100 },
      { label: 'Signed up', value: 74 },
      { label: 'Tried', value: 52 },
      { label: 'Paid', value: edited ? 35 : 27 },
    ];
    const span = (height - 55) / stages.length;
    const first = stages[0]!.value,
      last = stages[stages.length - 1]!.value;
    const scene = tiers(
      width,
      stages.map(({ label, value }, i) => ({
        label,
        value,
        top: 35 + i * span,
        bottom: 35 + (i + 1) * span,
        topRatio: value / first,
        bottomRatio: (stages[i + 1]?.value ?? value) / first,
      })),
      'top',
    );
    return {
      ...scene,
      note: `${last} of ${first} visitors paid. Later stages are subsets of earlier ones.`,
    };
  },
} satisfies Recipe;
