import { stacked } from './stacks.js';
export default {
  title: '100% stacks',
  unit: '%',
  edit: 'Add 9 social visits in February',
  encoding: 'Column segments show channel share of monthly visits. Percentages are rounded to one decimal place.',
  draw: stacked('percent'),
};
