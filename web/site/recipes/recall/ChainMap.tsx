/** The map. This page gives the places, the pictures and the lines. The chart of the library keeps the press, the keys, the words and the ring. */
import { useMemo } from 'react';
import { networkMap } from 'vizfootprint/analysis';
import type { SessionViewState } from 'vizfootprint/ui';
import { autoLayout, VizNetwork, type NetworkEdgeMark, type NetworkMarkState, type NetworkNodeMark } from 'vizfootprint/ui/network';
import { VizTheme } from 'vizfootprint/ui/theme';
import { selectionsFor } from '../../network-page/steps';
import { useInView } from '../../network-page/useInView';
import { columns, ends, kinds, map, placeOf, places, reports, trips, type Place } from './chain';
import { columnLayout } from './columnLayout';
import { foundBy, leadsTo, walkNow } from './found';
import { Picture } from './pictures';
import type { Recall } from './session';
import { MARGIN, sizesOf, type Sizes } from './sizes';
import { count, placeWords } from './words';

const columnOf = places.map(({ kind }) => kinds.findIndex((one) => one.kind === kind));
// the chart asks for positions, and does not read them when it has a layout
const nodes = places.map((row) => ({ id: row.place, x: 0, y: 0, row: { ...row } }));
const edges = trips.map((row) => ({ source: row.from, target: row.to, sx: 0, sy: 0, tx: 0, ty: 0, row: { ...row } }));
const at = (name: string) => places.findIndex(({ place }) => place === name);

const look = ({ reached, dimmed, pointed, selected }: NetworkMarkState, seed: boolean) =>
  [seed ? 'chosen' : reached || selected ? 'reached' : dimmed && 'faded', pointed && 'pointed'].filter(Boolean).join(' ');

function Tile({ state, sizes: { width, height, text, beside }, of, seed, leads }: {
  readonly state: NetworkMarkState; readonly sizes: Sizes; readonly of: Place; readonly seed: boolean; readonly leads: number;
}) {
  const note = of.sick !== null ? count(of.sick, 'sick guest') : of.grows, [left, top] = [-width / 2, -height / 2], picture = 2 * text;
  return <g {...useInView(state.focused)} className={`place ${look(state, seed)}`}>
    <rect className="tile" x={left} y={top} width={width} height={height} rx={0.6 * text} />
    {beside ? <>
      <Picture of={of} x={left + 1.7 * text} y={0} size={picture} />
      <text x={left + 3.2 * text} y={note ? -0.6 * text : 0} fontSize={text}>{of.place}</text>
      {note && <text className="note" x={left + 3.2 * text} y={0.75 * text} fontSize={0.86 * text}>{note}</text>}
    </> : <>
      <Picture of={of} x={0} y={-0.75 * text} size={picture} />
      <text textAnchor="middle" y={1.45 * text} fontSize={text}>{of.place}</text>
    </>}
    {of.sick !== null && <g className="sick" transform={`translate(${left + 0.3 * text} ${top + 0.3 * text})`}><circle r={0.75 * text} /><text textAnchor="middle" fontSize={text}>!</text></g>}
    {leads > 0 && <g className={leads === reports.length ? 'leads all' : 'leads'} transform={`translate(${width / 2 - 1.2 * text} ${top})`}>
      <rect x={-1.75 * text} y={-0.72 * text} width={3.5 * text} height={1.44 * text} rx={0.72 * text} />
      <text textAnchor="middle" fontSize={0.9 * text}>{leads} of {reports.length}</text>
    </g>}
  </g>;
}

export function ChainMap({ recall: { view, locators, ask, letGo }, state, room, em, title }: { readonly recall: Recall; readonly state: SessionViewState; readonly room: number; readonly em: number; readonly title: string }) {
  const walk = walkNow(state), found = useMemo(() => foundBy(state), [state]);
  const sizes = useMemo(() => sizesOf(room, em), [room, em]), { width, height, text, apart, across } = sizes;
  const layout = useMemo(() => columnLayout(columnOf, across, apart), [across, apart]);
  // where the chart puts them, so that this page can draw its lines from side to side
  const drawn = useMemo(() => {
    const answer = networkMap(layout, { nodes: places.map(() => ({ width, height })), edges: trips.map(({ from, to }) => ({ source: at(from), target: at(to) })), directed: true });
    if ('rejected' in answer) throw new Error(answer.rejected);
    return answer;
  }, [layout, width, height]);

  const node = useMemo(() => ({
    shape: { width, height },
    draw: ({ node: { id }, state }: NetworkNodeMark) => <Tile state={state} sizes={sizes} of={placeOf(id)} seed={walk?.seed === id} leads={leadsTo(found, id)} />,
    words: ({ id }: { readonly id: string }) => placeWords(placeOf(id), found),
  }), [sizes, walk, found]);
  const edge = useMemo(() => ({ edge: { source, target }, state }: NetworkEdgeMark) => {
    const [from, to] = [drawn.places[at(source)]!, drawn.places[at(target)]!];
    const [start, end] = [from.x + width / 2, to.x - width / 2 - 2], middle = (start + end) / 2, line = `M${start} ${from.y}C${middle} ${from.y} ${middle} ${to.y} ${end} ${to.y}`;
    const tip = 0.5 * text;
    return <g className={`trip ${look(state, false)}`}>
      <path d={line} />
      {/* the salad moves along the way for a moment, each time a question is answered */}
      {state.selected && <path key={walk?.seed} className="flow" d={line} />}
      <path d={`M${end - tip} ${to.y - 0.7 * tip}L${end} ${to.y}L${end - tip} ${to.y + 0.7 * tip}`} />
    </g>;
  }, [drawn, width, text, walk]);

  return <div className="chain" style={{ width: across + 2 * MARGIN }}>
    <ol className="kinds" style={{ gridTemplateColumns: `repeat(${kinds.length}, ${width}px)`, paddingInline: MARGIN }}>{kinds.map(({ kind, title }) => <li key={kind}>{title}</li>)}</ol>
    <VizTheme tokens={{ typography: { scale: String(text / 11) } }}>
      <VizNetwork
        ariaLabel={title} viewId="map" nodes={nodes} edges={edges} keyField={columns.key} layout={autoLayout(layout)} width={across + 2 * MARGIN} height={drawn.height + 2 * MARGIN}
        directed ends={{ source: columns.source, target: columns.target, labels: ends }} node={node} edge={edge} {...selectionsFor(state, map)} locate={locators.get(map.nodes)}
        // on this page a press asks a question, so it lands as a walk
        onEmit={({ rawValue }) => void (rawValue === null ? letGo() : ask(String(rawValue)))}
        walk={{ field: columns.source, emit: (emission) => view.emit(map.edges, emission), question: { derivation: 'upstream' } }}
      />
    </VizTheme>
  </div>;
}
