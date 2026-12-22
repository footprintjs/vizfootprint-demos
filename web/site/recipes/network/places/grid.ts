import { grid } from 'vizfootprint/analysis';
import type { Place } from './contract';

/** One row for each department. */
export const inGrid: Place = ({ things, ...network }) => {
  const all = things.map((thing) => thing.department);
  const names = [...new Set(all)];
  const filled = names.map(() => 0);
  const cells = all.map((department) => {
    const row = names.indexOf(department);
    return [row, filled[row]!++] as const;
  });
  return grid.place({ ...network, options: { cells } });
};
