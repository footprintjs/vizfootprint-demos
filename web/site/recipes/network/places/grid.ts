import { grid, type NetworkLayout } from 'vizfootprint/analysis';
import { things } from '../shop';

const names = [...new Set(things.map(({ department }) => department))];
const filled = names.map(() => 0);
const cells = things.map(({ department }) => {
  const row = names.indexOf(department);
  return [row, filled[row]!++] as const;
});
/** One row for each department. */
export const inGrid: NetworkLayout = { name: 'grid', place: (network) => grid.place({ ...network, options: { cells } }) };
