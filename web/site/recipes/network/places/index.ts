import type { Thing } from '../shop';
import type { Place } from './contract';
import { byTheClock } from './clock';
import clockCode from './clock.ts?raw';
import { inGrid } from './grid';
import gridCode from './grid.ts?raw';
import { inLayers } from './layers';
import layersCode from './layers.ts?raw';

export interface Placement {
  readonly title: string;
  readonly place: Place;
  /** What a row of the map is called, when its rows mean something. */
  readonly rowName?: (thing: Thing) => string;
  /** The file of `place`, as it is in this folder. */
  readonly file: string;
  readonly code: string;
}

export const placements = {
  layers: { title: 'In layers', place: inLayers, file: 'places/layers.ts', code: layersCode },
  grid: { title: 'In a grid', place: inGrid, rowName: ({ department }) => department, file: 'places/grid.ts', code: gridCode },
  clock: { title: 'By my own function', place: byTheClock, rowName: ({ ready }) => `${String(ready).padStart(2, '0')}:00`, file: 'places/clock.ts', code: clockCode },
} satisfies Readonly<Record<string, Placement>>;
export type PlacementName = keyof typeof placements;
