import type { Place } from './contract';

/** By the clock: my own rule, no layout. */
export const byTheClock: Place = ({ things }) => {
  const beside: Record<number, number> = {};
  return things.map(({ ready }) => {
    beside[ready] = (beside[ready] ?? -1) + 1;
    return { x: beside[ready], y: ready };
  });
};
