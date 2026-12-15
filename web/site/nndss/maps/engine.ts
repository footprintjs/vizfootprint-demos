import { executeBySize, type DatasetStats, type EngineThresholds } from 'vizfootprint/data';

const MiB = 1024 ** 2;

// Example host limits. The library leaves both byte limits and the WASM row ceiling open.
export const limits: EngineThresholds = {
  maxMemoryRows: 300_000, maxMemoryBytes: 64 * MiB,
  maxWasmRows: 2_000_000, maxWasmBytes: 512 * MiB,
};

export const scenarios = [
  { label: '90,300 rows', stats: { rowCountEstimate: 90_300 } },
  { label: '90,300 rows · 128 MiB', stats: { rowCountEstimate: 90_300, byteSizeEstimate: 128 * MiB } },
  { label: '1M rows', stats: { rowCountEstimate: 1_000_000 } },
  { label: '5M rows', stats: { rowCountEstimate: 5_000_000 } },
  { label: 'Unknown size', stats: {} },
] as const;

/** Ask the public router to choose a label. This exercise never opens a connection. */
export function planRoute(stats: DatasetStats, wasm: boolean) {
  const adapters = { memory: 'In memory', wasm: wasm ? 'DuckDB-WASM' : undefined, server: 'Host server' };
  return executeBySize({ stats, thresholds: limits, adapters }, label => label, 'region count');
}
