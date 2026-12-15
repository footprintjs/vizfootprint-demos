import { stacked } from './stacks.js';
export default {
  title: 'Streamgraph',
  unit: 'visits',
  edit: 'Add 9 social visits in February',
  encoding:
    'Monthly visits by channel. The thickness of each centered band gives the count. Only the four observation dates have targets.',
  draw: stacked('stream'),
};
