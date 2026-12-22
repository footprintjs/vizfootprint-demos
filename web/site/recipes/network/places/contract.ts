import type { LayoutInput, NodePlace } from 'vizfootprint/analysis';
import type { Thing } from '../shop';

/** The network as a layout of the library takes it, and the rows behind its nodes, in the same order. */
export interface Placing extends LayoutInput {
  readonly things: readonly Thing[];
}
/** One place for each node: its middle, with y growing downward. Any unit will do, `../plan.ts` finds the scale. */
export type Place = (network: Placing) => readonly NodePlace[];
