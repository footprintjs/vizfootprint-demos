/** The network chart of the library, with boxes and lines of this page's own. */
import { useEffect, useMemo, useRef } from 'react';
import type { SessionViewState } from 'vizfootprint/ui';
import { VizNetwork, type NetworkEdgeMark, type NetworkMarkState, type NetworkNodeMark } from 'vizfootprint/ui/network';
import { lineAt, wordsOf } from './drawings/contract';
import { ASIDE, type Plan } from './plan';
import { selectionsFor, type Cafe } from './session';
import { columns, ends, lines, things } from './shop';

// what a walk reached comes before `dimmed`, which is also true of every mark the pointed one does not touch
const look = ({ selected, reached, dimmed, pointed }: NetworkMarkState) =>
  [selected ? 'chosen' : reached ? 'reached' : dimmed && 'faded', pointed && 'pointed'].filter(Boolean).join(' ');

/** The map may be wider than a phone: bring the mark the keyboard is on into view. */
function useInView(focused: boolean) {
  const mark = useRef<SVGGElement>(null);
  useEffect(() => { if (focused) mark.current!.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [focused]);
  return { ref: mark, 'data-here': focused || undefined };
}
function Box({ mark: { node, shape, state }, text, rowName }: { readonly mark: NetworkNodeMark; readonly text: number; readonly rowName: string | undefined }) {
  const { width, height } = shape as { width: number; height: number };
  return <g {...useInView(state.focused)} className={`box ${look(state)}`}>
    {rowName && wordsOf(rowName).map((word, i, all) =>
      <text key={`row ${word}`} className="row-name" x={-width / 2 - ASIDE} y={lineAt(i, all.length, text)} fontSize={text}>{word}</text>)}
    <rect x={-width / 2} y={-height / 2} width={width} height={height} rx={7} />
    {wordsOf(node.id).map((word, i, all) => <text key={word} y={lineAt(i, all.length, text)} fontSize={text}>{word}</text>)}
  </g>;
}
function Line({ mark: { path, arrow, state } }: { readonly mark: NetworkEdgeMark }) {
  return <g {...useInView(state.focused)} className={`line ${look(state)}`}>
    <path d={path} />
    <polygon points={arrow!.map(({ x, y }) => `${x},${y}`).join(' ')} />
  </g>;
}
const drawLine = (mark: NetworkEdgeMark) => <Line mark={mark} />;

export function ChartMap({ cafe, state, plan, title, note }: {
  readonly cafe: Cafe; readonly state: SessionViewState; readonly plan: Plan; readonly title: string; readonly note: (words: string) => void;
}) {
  const { box, picture, width, height, rowNames } = plan;
  // the chart counts y upward, as a chart does
  const { nodes, edges } = useMemo(() => {
    const at = new Map(picture.nodes.map(({ key, x, y }) => [key, { x, y: -y }]));
    return {
      nodes: things.map((row) => ({ id: row.thing, ...at.get(row.thing)!, row: { ...row } })),
      edges: lines.map((row) => {
        const [from, to] = [at.get(row.from)!, at.get(row.to)!];
        return { source: row.from, target: row.to, sx: from.x, sy: from.y, tx: to.x, ty: to.y, row: { ...row } };
      }),
    };
  }, [picture]);
  const node = useMemo(() => ({
    shape: { width: box.width, height: box.height },
    draw: (mark: NetworkNodeMark) => <Box mark={mark} text={box.text} rowName={rowNames.get(mark.node.id)} />,
  }), [box, rowNames]);
  const domain = useMemo(() => ({ x: [0, width], y: [-height, 0] }) as const, [width, height]);

  // what the chart says about its own drawing, for a page whose map is wider than the room
  const map = useRef<HTMLDivElement>(null);
  useEffect(() => note(map.current!.querySelector(':scope > svg > text')?.textContent ?? ''));

  return <div className="map vzf" ref={map} style={{ width }}>
    <VizNetwork
      ariaLabel={title} viewId="map" nodes={nodes} edges={edges} keyField={columns.key} width={width} height={height} domain={domain}
      directed ends={{ source: columns.source, target: columns.target, labels: ends }}
      node={node} edge={drawLine} {...selectionsFor(state)}
      onEmit={cafe.voice.things} edgePress={{ field: columns.edgeKey, emit: cafe.voice.lines }}
      // Alt and a press asks the question of the button "What this reaches"
      walk={{ field: columns.source, emit: cafe.voice.lines, question: { derivation: 'downstream' } }}
    />
  </div>;
}
