import type { NetworkLayout } from 'vizfootprint/analysis';
import type { Thing } from '../shop';

/** One way to place the things. */
export interface Placement {
  readonly title: string;
  /** Gives the middle of each box in pixels, with y growing downward, in the order of the things. */
  readonly layout: NetworkLayout;
  /** What a row of the map means, when it means something. Each box says it under its name. */
  readonly rowOf?: (thing: Thing) => string;
  /** The file of `layout`, as it is in this folder. */
  readonly file: string;
  readonly code: string;
}
