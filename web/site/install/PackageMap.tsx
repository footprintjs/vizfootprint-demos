/** The map: the network chart of the library as it comes, with boxes to open. */
import { useMemo } from 'react';
import { layered, placesOnMap, type NetworkLayout } from 'vizfootprint/analysis';
import type { SessionViewState } from 'vizfootprint/ui';
import { autoLayout, boxNode, VizNetwork, type NetworkNodeMark } from 'vizfootprint/ui/network';
import { VizTheme } from 'vizfootprint/ui/theme';
import { KeyboardHere } from '../network-page/KeyboardHere';
import { selectionsFor } from '../network-page/steps';
import { LEVELS, needs, places } from './packages';
import { ends, map, type Install } from './session';

type Maps = ReturnType<Install['maps']['getState']>;

// the chart finds the places, so nobody gives any
const nodes = places.map((row) => ({ id: row.place, label: row.package, x: 0, y: 0, row }));
const edges = needs.map((row) => ({ source: row.from, target: row.to, sx: 0, sy: 0, tx: 0, ty: 0, row }));

/** A box with room for every name, in pixels at a scale of 1. The longest name needs 218.04 of them. */
const BOX = { width: 219, height: 72 };
/** What the chart writes above a map, and the margin it keeps beside it, in pixels at a scale of 1. */
const [ABOVE, BESIDE] = [122, 36];
/** At a smaller scale the names get hard to read. */
const LEAST = 0.8;

/** The layers of the library, a little closer to each other: it is told of lower boxes. The gaps grow and shrink with the boxes. */
const layersAt = (scale: number, apart: number): NetworkLayout => ({
  name: 'closer layers',
  place: (network) => layered
    .place({ ...network, nodes: network.nodes.map(({ width, height }) => ({ width: width / scale + apart, height: height / scale - 24 })) })
    .map((at) => at && { x: at.x * scale, y: at.y * scale }),
});

/** How wide and how high a map is, drawn at this scale. */
function sizeAt(open: Maps, scale: number, apart: number): readonly [wide: number, high: number] {
  if (open.status !== 'ready') return [1, 1];
  const [width, height] = [BOX.width * scale, BOX.height * scale];
  // where the chart will put the boxes
  const drawn = placesOnMap(open.map, { size: { width: 1, height: 0 }, sizes: open.map.nodes.map(() => ({ width, height })), layout: layersAt(scale, apart) });
  if ('rejected' in drawn) return [1, 1];
  const across = (of: 'x' | 'y') => { const all = drawn.places.map((place) => place![of]); return Math.max(...all) - Math.min(...all); };
  return [across('x') + width, across('y') + height];
}

/** Boxes stand further apart where a map can still be whole in its frame that way, and fewer lines run behind one. */
function apartOf(open: Maps, width: number, em: number): number {
  const far = 90;
  return width >= 900 * em && sizeAt(open, LEAST * em, far)[0] + BESIDE <= width ? far : 0;
}

/** The scale at which a map stands whole in its frame. It stops at the least, and then the frame scrolls. */
function fitOf(open: Maps, width: number, height: number, em: number, apart: number): number {
  const [least, most] = [LEAST * em, Math.min(1.5 * em, width / (BOX.width + 20))];
  let scale = em;
  // a map grows with its scale, only not all of it does: so look again at what came of it
  for (let round = 0; round < 4; round++) {
    const [wide, high] = sizeAt(open, scale, apart);
    scale = Math.min(most, Math.max(least, scale * Math.min((width - BESIDE) / wide, (height - ABOVE * em) / high)));
  }
  return scale;
}

/** Along the bottom of a box: how much of the room in the open box it takes. */
function Share({ mark: { node, shape }, of }: { readonly mark: NetworkNodeMark; readonly of: number }) {
  const { width, height } = shape as { readonly width: number; readonly height: number };
  const [thick, side] = [height / 14, height / 5], long = width - 2 * side, part = Number(node.row?.bytes ?? 0) / of;
  return <g transform={`translate(${-long / 2} ${height / 2 - side})`}>
    <rect className="whole" width={long} height={thick} rx={thick / 2} />
    {part > 0 && <rect className="share" width={Math.max(3, part * long)} height={thick} rx={thick / 2} />}
  </g>;
}

export function PackageMap({ install: { view, locators }, open, path, state, total, width, height, em }: {
  readonly install: Install; readonly open: Maps; readonly path: readonly string[]; readonly state: SessionViewState; readonly total: number; readonly width: number; readonly height: number; readonly em: number;
}) {
  const apart = useMemo(() => apartOf(open, width, em), [open, width, em]);
  const scale = useMemo(() => fitOf(open, width, height, em, apart), [open, width, height, em, apart]);
  const layout = useMemo(() => autoLayout(layersAt(scale, apart)), [scale, apart]);
  // on a phone the frame is no higher than its map
  const high = useMemo(() => (width < 900 * em ? Math.min(height, sizeAt(open, scale, apart)[1] + ABOVE * em) : height), [open, scale, apart, width, height, em]);
  const node = useMemo(() => {
    const box = boxNode({ width: BOX.width * scale });
    /** A neighbour stands beside the open box and is not in it, so it has no share of it. */
    const isIn = ({ node }: NetworkNodeMark) => path.every((each, i) => node.row?.[LEVELS[i]!] === each);
    return { ...box, draw: (mark: NetworkNodeMark) => (isIn(mark) ? <>{box.draw(mark)}<Share mark={mark} of={total} /></> : <g className="outside">{box.draw(mark)}</g>) };
  }, [scale, path, total]);
  return <KeyboardHere height={high}><VizTheme tokens={{ typography: { scale: String(1.15 * scale) } }}>
    <VizNetwork
      viewId="map" ariaLabel="What needs what, and what is only there because of it" keyField="place"
      nodes={nodes} edges={edges} maps={open} layout={layout} width={width} height={high}
      directed ends={{ source: 'from', target: 'to', labels: ends }}
      node={node} nodeChannels={{ label: { field: 'package' }, subtitle: { field: 'size' }, badge: { field: 'more', label: 'how many more are in it' } }}
      locate={locators.get(map.nodes)} {...selectionsFor(state, map)}
      onEmit={(emission) => view.emit(map.nodes, emission)}
    />
  </VizTheme></KeyboardHere>;
}
