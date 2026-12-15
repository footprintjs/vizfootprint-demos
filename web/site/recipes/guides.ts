import type { Guide, Month } from './contract.js';

/** One reference for the whole current year, independent of the selected month. */
export function salesGuide(rows: readonly Month[], choice: Guide) {
  if (choice === 'off') return;
  const values = rows.flatMap(({ actual }) =>
    actual !== null && Number.isFinite(actual) && actual >= 0 ? [actual] : []);
  if (!values.length) return;
  if (choice === 'mean') {
    const sum = values.reduce((total, x) => total + x, 0);
    const value = Number.isFinite(sum) ? sum / values.length
      : values.reduce((mean, x, i) => mean + (x - mean) / (i + 1), 0);
    return { label: 'Mean sales', value };
  }
  values.sort((a, b) => a - b);
  const low = values[Math.floor((values.length - 1) / 2)]!;
  const high = values[Math.floor(values.length / 2)]!;
  return { label: 'Median sales', value: low + (high - low) / 2 };
}
