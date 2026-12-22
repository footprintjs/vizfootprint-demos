/** Step 4: the chart of the library as it comes, with boxes to open, two kinds of lines and a legend. */
import { useEffect, useMemo, useState } from 'react';
import { layered } from 'vizfootprint/analysis';
import type { SessionViewState } from 'vizfootprint/ui';
import { autoLayout, boxNode, edgeKinds, VizNetwork, type NetworkNodeSlot } from 'vizfootprint/ui/network';
import { VizTheme } from 'vizfootprint/ui/theme';
import { showKeyboard } from './keyboard';
import { inside, selectionsFor, type Cafe } from './session';
import { columns, ends, lines } from './shop';
import { boxWords, ways } from './words';

const edges = lines.map((row) => ({ source: row.from, target: row.to, sx: 0, sy: 0, tx: 0, ty: 0, row: { ...row } }));

export function InsideMap({ cafe, state, maps, width, height, em, title }: {
  readonly cafe: Cafe; readonly state: SessionViewState; readonly maps: ReturnType<Cafe['maps']['getState']>; readonly width: number; readonly height: number; readonly em: number; readonly title: string;
}) {
  // larger text makes a larger box, as long as one stands whole in the frame
  const scale = Math.min(em, width / 200);
  const node = useMemo((): NetworkNodeSlot => ({ ...boxNode({ width: 185 * scale }), words: ({ row }) => boxWords(row as Cafe['places'][number]) }), [scale]);
  const nodes = useMemo(() => cafe.places.map((row) => ({ id: row.place, x: 0, y: 0, row })), [cafe]);
  const kinds = useMemo(() => edgeKinds({
    field: 'how', looks: { pipe: { label: ways.pipe }, hand: { label: ways.hand, light: true } }, emit: (emission) => cafe.view.emit(inside.edges, emission),
  }), [cafe]);
  // the chart moves its own frame for the keyboard, so the page only has to show the whole of that frame
  const [here, setHere] = useState(false);
  useEffect(() => { showKeyboard(); }, [here, height]);

  return <div className="map inside" data-here={here || undefined} onKeyUp={() => { setHere(true); showKeyboard(); }} onPointerDown={() => setHere(false)} onBlur={() => setHere(false)}>
    <VizTheme tokens={{ typography: { scale: String(1.2 * scale) } }}>
      <VizNetwork
        ariaLabel={title} viewId="inside" nodes={nodes} edges={edges} keyField="place" maps={maps} layout={autoLayout(layered)} width={width} height={height}
        directed ends={{ source: columns.source, target: columns.target, labels: ends }}
        node={node} nodeChannels={{ status: { field: 'state' }, tone: { field: 'health' }, badge: { field: 'open_faults', label: 'open faults' } }}
        edgeKinds={kinds} {...selectionsFor(state, inside)}
        onEmit={(emission) => cafe.view.emit(inside.nodes, emission)} // answered, so the chart can say what became of a press
      />
    </VizTheme>
  </div>;
}
