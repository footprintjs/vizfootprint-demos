/** The day of one plane, from the first flight to the last: a network of its own, where each row is a flight and each arrow the plane that flew on. */
import { useMemo } from 'react';
import { networkMap, type NetworkLayout } from 'vizfootprint/analysis';
import { autoLayout, VizNetwork, type NetworkEdgeMark, type NetworkNodeMark } from 'vizfootprint/ui/network';
import { VizTheme } from 'vizfootprint/ui/theme';
import type { Walk } from '../network-page/steps';
import { chainOf, newMinutes } from './chain';
import { flightOf } from './flights';
import { originOf } from './origin';
import { Row, Words } from './Row';
import { LEFT, passedOn, rowsOf, SMALL } from './rows';
import { ends, type Flights } from './session';
import { beginWords, count, lateWords, listed, shortWords, stopWords, titleOf } from './words';

/** The margin the chart keeps around its drawing. The page takes it back, so the rows are as wide as the text above them. */
const MARGIN = 16;
/** One row under the other. */
const oneUnderTheOther = (apart: number): NetworkLayout => ({
  name: 'one after the other',
  place({ nodes }) { let end = -apart; return nodes.map(({ width, height }) => { end += apart + height; return { x: width / 2, y: end - height / 2 }; }); },
});

export function PlaneDay({ page: { ask, letGo }, walk, room, em }: { readonly page: Flights; readonly walk: Walk; readonly room: number; readonly em: number }) {
  const chain = useMemo(() => chainOf(walk.seed), [walk.seed]), stop = stopWords(chain[0]!);
  // a walk forward asks what came after, and not where it began
  const origin = walk.derivation === 'upstream' ? originOf(flightOf(walk.seed)) : undefined;
  const text = 13 * em, width = room;
  const { rows, passed, apart, layout, drawn } = useMemo(() => {
    const rows = rowsOf(chain, width / text, origin), passed = chain.slice(1).map((one) => passedOn(one, width / text)), apart = (0.95 + 1.15 * Math.max(1, ...passed.map((lines) => lines.length))) * text;
    const layout = oneUnderTheOther(apart), drawn = networkMap(layout, { nodes: rows.map(({ height }) => ({ width, height: height * text })), edges: [], directed: true });
    if ('rejected' in drawn) throw new Error(drawn.rejected);
    return { rows, passed, apart, layout: autoLayout(layout), drawn };
  }, [chain, origin, width, text]);
  const nodes = useMemo(() => chain.map((row) => ({ id: row.flight, x: 0, y: 0, row })), [chain]);
  const edges = useMemo(() => chain.slice(1).map((row, i) => ({ source: chain[i]!.flight, target: row.flight, sx: 0, sy: 0, tx: 0, ty: 0, row: { handover: row.flight, before: chain[i]!.flight, after: row.flight } })), [chain]);
  const most = Math.max(30, ...chain.map(({ late }) => late)), on = (key: string) => key === walk.seed || walk.ids.includes(key);

  const nth = (key: string) => chain.findIndex(({ flight }) => flight === key);
  const node = useMemo(() => ({
    shape: ({ id }: { readonly id: string }) => ({ width, height: rows[nth(id)]!.height * text }),
    draw: ({ node: { id }, state }: NetworkNodeMark) => <Row row={rows[nth(id)]!} nth={nth(id) + 1} look={[id === walk.seed ? 'chosen' : on(id) ? 'reached' : 'faded', beginWords(origin, flightOf(id)) && 'origin', state.pointed && 'pointed'].filter(Boolean).join(' ')} {...{ width, text, most }} />,
    words: ({ id }: { readonly id: string }) => {
      const one = flightOf(id), fresh = newMinutes(one);
      return [titleOf(one), lateWords(one.late, 'minute'), beginWords(origin, one), one.handed && `${count(one.handed, 'minute')} came with the plane`, fresh.length && `new: ${listed(fresh.map(({ reason, minutes }) => `${shortWords[reason]} ${count(minutes, 'minute')}`))}`].filter(Boolean).join(', ');
    },
  }), [rows, walk, origin, width, text, most]);
  const edge = useMemo(() => ({ edge: { source, target } }: NetworkEdgeMark) => {
    const i = nth(source), x = 1.35 * text, top = drawn.places[i]!.y + (rows[i]!.height * text) / 2, bottom = top + apart, lines = passed[i]!;
    return <g className={`flown ${on(source) && on(target) ? 'reached' : 'faded'}`}>
      <path d={`M${x} ${top}V${bottom - 2}M${x - 0.35 * text} ${bottom - 0.5 * text}L${x} ${bottom - 2}L${x + 0.35 * text} ${bottom - 0.5 * text}`} />
      {lines.map((line, n) => <Words key={n} line={line} x={LEFT * text} y={(top + bottom) / 2 + (n - (lines.length - 1) / 2) * 1.15 * text} size={SMALL * text} long={width - LEFT * text} />)}
    </g>;
  }, [rows, passed, drawn, walk, width, text]);

  return <div className="day">
    <svg className="patterns" aria-hidden="true"><pattern id="handed" width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M1 0V5" /></pattern></svg>
    {stop && <p className="stops"><b>The record stops here:</b> {stop}</p>}
    <VizTheme tokens={{ typography: { scale: String(text / 11) } }}>
    <VizNetwork
      ariaLabel="The day of one plane, flight after flight" viewId="chain" nodes={nodes} edges={edges} keyField="flight" layout={layout} width={room + 2 * MARGIN} height={drawn.height + 2 * MARGIN}
      directed ends={{ source: 'before', target: 'after', labels: ends }} node={node} edge={edge}
      // on this page a press asks a question, so it lands as a walk
      onEmit={({ rawValue }) => void (rawValue === null || rawValue === walk.seed ? letGo() : ask(String(rawValue)))}
    />
    </VizTheme>
  </div>;
}
