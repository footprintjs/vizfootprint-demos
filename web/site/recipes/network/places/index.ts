import type { Placement } from './contract';
import { byTheClock } from './clock';
import clockCode from './clock.ts?raw';
import { inGrid } from './grid';
import gridCode from './grid.ts?raw';
import { inLayers } from './layers';
import layersCode from './layers.ts?raw';

export const placements: Readonly<Record<'layers' | 'grid' | 'clock', Placement>> = {
  layers: { title: 'In layers', layout: inLayers, file: 'places/layers.ts', code: layersCode },
  grid: { title: 'In a grid', layout: inGrid, rowOf: ({ department }) => department, file: 'places/grid.ts', code: gridCode },
  clock: { title: 'By my own function', layout: byTheClock, rowOf: ({ ready }) => `${String(ready).padStart(2, '0')}:00`, file: 'places/clock.ts', code: clockCode },
};
export type PlacementName = keyof typeof placements;
