/** What stands under the map: the facts of one package, and the years. */
import { VizBar, type SessionViewState } from 'vizfootprint/ui';
import { selectionForView } from 'vizfootprint/ui/binding';
import { VizTheme } from 'vizfootprint/ui/theme';
import { useWidth } from '../network-page/useWidth';
import { packages } from './packages';
import { YEARS, type Install } from './session';
import { facts } from './words';

export function About({ name }: { readonly name: string }) {
  return <section className="card" aria-labelledby="about">
    <h2 id="about">{name}</h2>
    <dl className="facts">{facts(name).map(([what, is]) => <div key={what}><dt>{what}</dt><dd>{is}</dd></div>)}</dl>
    <p><a href={`https://www.npmjs.com/package/${name}`}>{name} on npm</a></p>
  </section>;
}

const every = packages.map(({ year }) => Number(year));
/** Every year from the first to the last, and how many of these packages are from it. */
const count = (rows: readonly { readonly year: string }[]) => Array.from({ length: Math.max(...every) - Math.min(...every) + 1 }, (_, i) => String(Math.min(...every) + i))
  .map((category) => ({ category, count: rows.filter(({ year }) => year === category).length }));

/** The chart keeps this much room at its left for an axis it does not draw. With it each year is wide enough to press, also on a phone of 360 pixels. */
const SPARE = 27;
/** Twelve years that a finger can tell apart, 24 pixels each, and what the chart keeps beside them. In a smaller window the chart moves in its frame. */
const LEAST = 12 * 24 + 53;

/** Counts these packages. `scope` says which they are. */
export function Years({ install: { view, locators }, state, inside, scope, em }: { readonly install: Install; readonly state: SessionViewState; readonly inside: ReadonlySet<string>; readonly scope: string; readonly em: number }) {
  const [box, room] = useWidth(), width = Math.max(room + SPARE, LEAST);
  // where the years would only just stand side by side the letters are larger, and then the chart writes them on the slant.
  // Never so large that a year is cut
  const scale = Math.min(width < 390 * em ? 1.2 * em : em, width / 230);
  return <section className="card" aria-labelledby="published">
    <h2 id="published">When each version was published</h2>
    <div id="years" ref={box} style={width > room + SPARE ? { overflowX: 'auto', paddingLeft: 5 } : undefined}><div style={{ width, marginLeft: -SPARE }}>
      <VizTheme tokens={{ typography: { scale: String(scale) } }}><VizBar viewId="years" field="year" ariaLabel="Packages by the year their version was published" width={width} height={190 * scale}
        // these numbers are counted here, so the chart offers no other column
        measurement={{ statistic: 'Packages', unit: 'packages', scope, window: `${Math.min(...every)} to ${Math.max(...every)}` }}
        data={count(packages.filter(({ name }) => inside.has(name)))} locate={locators.get(YEARS)}
        selection={selectionForView(state.selections, YEARS, 'intersect', state.links, state.cleared)} onEmit={(emission) => void view.emit(YEARS, emission)} /></VizTheme>
    </div></div>
    <p>Press a year, and the boxes that hold one of its packages stay bright. Press it again to let go.</p>
  </section>;
}
