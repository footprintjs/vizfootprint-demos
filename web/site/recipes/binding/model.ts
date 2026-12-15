import type { ChartContextAdapter, ContextSink } from 'vizfootprint-ui/binding'

export interface Row { name: string; value: number }

export type Renderer = (
  container: HTMLDivElement,
  bind: (adapter: ChartContextAdapter) => ContextSink,
  rows: readonly Row[],
) => { update(rows: readonly Row[], options?: { resetZoom: boolean }): void; dispose(): void }
