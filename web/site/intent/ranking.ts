import type { Inputs } from './ChartIntent.js';

// Demo presentation policy. The chart recommender checks the displayed grain.
export function ranking(categories: Inputs['categories']) {
  const sorted = [...categories].sort((a, b) => b.value - a.value);
  const bars = sorted.length > 10 ? sorted.slice(0, 8) : sorted;
  return { sorted, bars };
}
