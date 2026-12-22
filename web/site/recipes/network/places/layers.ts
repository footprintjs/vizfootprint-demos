import { layered, type NetworkLayout } from 'vizfootprint/analysis';

/** From top to bottom: a supplier stands above what it supplies. The gaps of the library are wide, so it is told of smaller boxes. */
export const inLayers: NetworkLayout = {
  name: 'layers',
  place: ({ nodes, ...network }) => layered.place({ ...network, nodes: nodes.map(({ width, height }) => ({ width: width - 30, height: height - 36 })) }),
};
