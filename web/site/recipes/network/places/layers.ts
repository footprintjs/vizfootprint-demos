import { layered } from 'vizfootprint/analysis';
import type { Place } from './contract';

/** From top to bottom: a supplier stands above what it supplies. */
export const inLayers: Place = (network) => layered.place(network);
