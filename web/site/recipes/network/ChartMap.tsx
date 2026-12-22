/** The network chart of the library, with boxes and lines of this page's own. The chart finds the places itself. */
import { useEffect, useMemo, useRef } from 'react';
import type { SessionViewState } from 'vizfootprint/ui';
import { VizTheme } from 'vizfootprint/ui/theme';
import { autoLayout, VizNetwork, type NetworkEdgeMark, type NetworkMarkState, type NetworkNodeMark } from 'vizfootprint/ui/network';
import { lineAt, wordsOf } from './drawings/contract';
import type { Placement } from './places/contract';
import type { Box } from './plan';
import { selectionsFor, type Cafe } from './session';
import { columns, ends, lines, things } from './shop';

// what a walk reached comes before `dimmed`, which is also true of every mark the pointed one does not touch
const look = ({ selected, reached, dimmed, pointed }: NetworkMarkState) =>
  [selected ? 'chosen' : reached ? 'reached' : dimmed && 'faded', pointed && 'pointed'].filter(Boolean).join(' ');

/** The chart moves the map sideways for the keyboard. The page moves too, so the mark also rests above the bar. */
function useInView(focused: boolean) {
  const mark = useRef<SVGGElement>(null);
  useEffect(() => { if (focused) mark.current!.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [focused]);
  return { ref: mark, 'data-here': focused || undefined };
}
function Thing({ mark: { node, shape, state }, text, row, asked }: { readonly mark: NetworkNodeMark; readonly text: number; readonly row: string | undefined; readonly asked: boolean }) {
  const { width, height } = shape as { width: number; height: number };
  const words = wordsOf(node.id), middle = row ? -0.55 * text : 0;
  return <g {...useInView(state.focused)} className={`box ${look(state)}`} data-asked={asked || undefined}>
    <rect x={-width / 2} y={-height / 2} width={width} height={height} rx={7} />
    {words.map((word, i) => <text key={word} y={middle + lineAt(i, words.length, text)} fontSize={text}>{word}</text>)}
    {row && <text className="row" y={height / 2 - 0.75 * text} fontSize={0.85 * text}>{row}</text>}
  </g>;
}
function Line({ mark: { path, arrow, state } }: { readonly mark: NetworkEdgeMark }) {
  return <g {...useInView(state.focused)} className={`line ${look(state)}`}>
    <path d={path} />
    <polygon points={arrow!.map(({ x, y }) => `${x},${y}`).join(' ')} />
  </g>;
}
const drawLine = (mark: NetworkEdgeMark) => <Line mark={mark} />;

// the chart asks for positions, and does not read them when it has a layout
const nodes = things.map((row) => ({ id: row.thing, x: 0, y: 0, row: { ...row } }));
const edges = lines.map((row) => ({ source: row.from, target: row.to, sx: 0, sy: 0, tx: 0, ty: 0, row: { ...row } }));

export function ChartMap({ cafe, state, placement: { layout, rowOf }, box: { width, height, text }, title, asked }: {
  readonly cafe: Cafe; readonly state: SessionViewState; readonly placement: Placement; readonly box: Box; readonly title: string; readonly asked: string | undefined;
}) {
  const node = useMemo(() => ({
    shape: { width, height },
    draw: (mark: NetworkNodeMark) => <Thing mark={mark} text={text} row={rowOf?.(things.find(({ thing }) => thing === mark.node.id)!)} asked={mark.node.id === asked} />,
  }), [width, height, text, rowOf, asked]);

  // the text of the chart itself, beside the text this page draws
  return <div className="map"><VizTheme tokens={{ typography: { scale: String(text / 9) } }}>
    <VizNetwork
      ariaLabel={title} viewId="map" nodes={nodes} edges={edges} keyField={columns.key} layout={autoLayout(layout)}
      directed ends={{ source: columns.source, target: columns.target, labels: ends }}
      node={node} edge={drawLine} {...selectionsFor(state)}
      onEmit={cafe.voice.things} edgePress={{ field: columns.edgeKey, emit: cafe.voice.lines }}
      // Alt and a press asks the question of the button "What this reaches"
      walk={{ field: columns.source, emit: cafe.voice.lines, question: { derivation: 'downstream' } }}
    />
  </VizTheme></div>;
}
