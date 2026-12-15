import { stacked } from './stacks.js';
export default {
  title: 'Signed stacks',
  unit: 'visits',
  edit: 'Increase the February social loss by 9',
  encoding: 'Visit change by channel. Negative values accumulate downward and positive values upward, both from zero.',
  draw: stacked('signed'),
};
