/** The map of the airports: dots and lines of the network chart, on a drawing of the country, and the way of one plane over it. */
import { useMemo } from 'react';
import type { SessionViewState } from 'vizfootprint/ui';
import { selectionForView } from 'vizfootprint/ui/binding';
import { VizNetwork, type NetworkEdgeMark, type NetworkNodeMark } from 'vizfootprint/ui/network';
import { VizTheme } from 'vizfootprint/ui/theme';
import { KeyboardHere } from '../network-page/KeyboardHere';
import { chainOf } from './chain';
import { borders, countryAt, ground, indexOf, legsOf, linesOf, MARGIN, radius, sizesOf } from './country';
import { airports, lateOnes, tally } from './flights';
import { labelsFor } from './labels';
import { MAP, type Asked, type Flights } from './session';
import { count } from './words';

const nodes = airports.map((row) => ({ id: row.airport, label: row.name, x: 0, y: 0, row: { ...row } }));
const nameOfDot = (i: number) => airports[i]!.name;

export function DayMap({ page: { view, locators, pick }, state, asked, room, em }: {
  readonly page: Flights; readonly state: SessionViewState; readonly asked: Asked; readonly room: number; readonly em: number;
}) {
  const { walk, airport, hours } = asked, seed = walk?.seed;
  const { scale, text, disc } = sizesOf(room, em);
  const country = useMemo(() => countryAt(scale), [scale]), { radii, at, layout, moved, width, height } = country;
  const { flights, late, edges } = useMemo(() => {
    const flights = lateOnes.filter(({ part }) => !hours.length || hours.includes(part)), from = tally(flights, ({ from }) => from);
    return { flights, late: airports.map(({ airport }) => from.get(airport) ?? 0), edges: linesOf(flights).map((line) => ({ ...line, label: `${count(line.row.late, 'late flight')} between them` })) };
  }, [hours.join()]);

  const legs = useMemo(() => (seed === undefined ? [] : legsOf(chainOf(seed), country, disc, em)), [seed, country, disc, em]);
  /** The airports in question, and the ones that the late flights of the picked one flew to. */
  const { lit, near } = useMemo(() => ({
    lit: new Set(seed !== undefined ? legs.flatMap(({ one }) => [one.from, one.to]) : airport === undefined ? [] : [airport]),
    near: new Set(seed === undefined ? flights.filter(({ from }) => from === airport).map(({ to }) => to) : []),
  }), [legs, seed, airport, flights]);
  const labels = useMemo(() => {
    const dots = airports.map(({ airport }, i) => ({ airport, name: nameOfDot(i), ...at[i]!, r: radius(late[i]!, scale), late: late[i]! })).sort((a, b) => b.late - a.late);
    const others = seed !== undefined ? [] : dots.filter(({ airport, late }) => !lit.has(airport) && (lit.size === 0 ? late > 0 : near.has(airport)));
    const taken = legs.map(({ middle: { x, y } }) => ({ left: x - disc, right: x + disc, top: y - disc, bottom: y + disc }));
    return labelsFor(dots.filter(({ airport }) => lit.has(airport)), others, { text, width: width - 2 * MARGIN, taken, most: Math.round(20 * Math.min(1, scale)) });
  }, [at, late, lit, near, seed, legs, text, scale, width]);

  const node = useMemo(() => ({
    // the frame, and what a press can hit, stay the same when a dot gets smaller
    shape: ({ id }: { readonly id: string }) => ({ r: radii[indexOf.get(id)!]! }),
    draw: ({ node: { id }, state }: NetworkNodeMark) => {
      const look = lit.has(id) ? 'lit' : lit.size > 0 ? !near.has(id) && 'faded' : state.dimmed && 'faded';
      return <circle className={['dot', look, state.pointed && 'pointed'].filter(Boolean).join(' ')} r={radius(late[indexOf.get(id)!]!, scale)} />;
    },
    words: ({ id }: { readonly id: string }) => { const i = indexOf.get(id)!; return `${nameOfDot(i)}, ${count(late[i]!, 'late flight')}`; },
  }), [radii, scale, late, lit, near]);
  const edge = useMemo(() => ({ edge: { source, target }, path, state }: NetworkEdgeMark) => {
    const look = (lit.has(source) && near.has(target)) || (lit.has(target) && near.has(source)) ? 'lit' : (lit.size > 0 || state.dimmed) && 'faded';
    return <path className={['way', look].filter(Boolean).join(' ')} d={path} />;
  }, [lit, near]);

  const part = (flight: string) => (walk!.ids.includes(flight) || flight === seed ? '' : ' other');
  return <KeyboardHere height={height}><VizTheme tokens={{ typography: { scale: String(text / 11) } }}><div className={seed === undefined ? 'country' : 'country quiet'} style={{ width, height }}>
    <svg className="land" aria-hidden="true" width={width} height={height}>
      <g transform={`translate(${MARGIN + moved.x} ${MARGIN + moved.y}) scale(${scale})`}><path className="ground" d={ground} /><path className="border" d={borders} /></g>
    </svg>
    <VizNetwork
      ariaLabel="Airports, and where late flights flew between them" viewId="map" nodes={nodes} edges={edges} keyField="airport" layout={layout} width={width} height={height}
      node={node} edge={edge} edgeLabelsOnFocus selection={selectionForView(state.selections, MAP, 'intersect', state.links, state.cleared)} locate={locators.get(MAP)}
      // a press on the airport that is picked already lets go of it. While a flight is on the map it asks for the list again
      onEmit={(emission) => void (walk && emission.rawValue === null && airport !== undefined ? pick(airport) : view.emit(MAP, emission))}
    />
    <svg className="over" aria-hidden="true" width={width} height={height}><g transform={`translate(${MARGIN} ${MARGIN})`}>
      {legs.map(({ one, line }, i) => <path key={`${seed} ${one.flight}`} className={`leg${part(one.flight)}`} pathLength={1} d={line} style={{ animationDelay: `${i * 0.35}s` }} />)}
      {labels.map(({ name, x, y, anchor }) => <text key={name} x={x} y={y} textAnchor={anchor} fontSize={text}>{name}</text>)}
      {legs.map(({ one, number, middle }, i) => <g key={`${seed} ${one.flight}`} className={`nth${part(one.flight)}`} style={{ animationDelay: `${i * 0.35}s` }} transform={`translate(${middle.x} ${middle.y})`}>
        <circle r={disc} /><text textAnchor="middle" fontSize={0.92 * text}>{number}</text>
      </g>)}
    </g></svg>
  </div></VizTheme></KeyboardHere>;
}
