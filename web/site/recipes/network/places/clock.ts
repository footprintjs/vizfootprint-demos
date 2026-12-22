import type { NetworkLayout } from 'vizfootprint/analysis';
import { things } from '../shop';

/** By the clock: my own rule, no layout of the library. */
export const byTheClock: NetworkLayout = {
  name: 'clock',
  place({ nodes }) {
    const beside: Record<number, number> = {};
    return things.map(({ ready }, i) => {
      beside[ready] = (beside[ready] ?? -1) + 1;
      return { x: beside[ready] * (nodes[i]!.width + 42), y: ready * (nodes[i]!.height + 34) };
    });
  },
};
