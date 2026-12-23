/** Three ways to a flight that work together: the airport, the time of day, and the list of what is left. */
import { VizBar } from 'vizfootprint/ui';
import type { SessionViewState } from 'vizfootprint/ui';
import { selectionForView } from 'vizfootprint/ui/binding';
import { VizTheme } from 'vizfootprint/ui/theme';
import { useWidth } from '../network-page/useWidth';
import { lateOnes, nameOf, parts, tally, type Flight } from './flights';
import { From } from './From';
import { HOURS, type Asked, type Flights } from './session';
import { count, lateWords, shownWords, span } from './words';

/** So many rows are enough to look through when nobody has said where to look. */
const MOST = 50;

const handedPart = ({ handed, late }: Flight) => (!handed ? 'its own delay' : handed === late ? 'all of it came with the plane' : `${span(handed)} came with the plane`);

export function Find({ page: { view, locators, pick, ask }, state, asked, em }: { readonly page: Flights; readonly state: SessionViewState; readonly asked: Asked; readonly em: number }) {
  const [box, width] = useWidth(), { airport, hours } = asked;
  const here = lateOnes.filter((one) => airport === undefined || one.from === airport), rows = here.filter(({ part }) => !hours.length || hours.includes(part));
  // the board of an airport has its flights in the order of the day. Without an airport the latest are the ones to look at
  const listed = airport === undefined ? [...rows].sort((a, b) => b.late - a.late).slice(0, MOST) : [...rows].sort((a, b) => (a.planned < b.planned ? -1 : 1));
  const bars = (flights: readonly Flight[]) => { const many = tally(flights, ({ part }) => part); return parts.map((part) => ({ category: part, count: many.get(part) ?? 0 })); };
  const scale = Math.min(em, width / 300);
  return <>
    <p className="from"><label htmlFor="from">It left from</label> <From airport={airport} pick={pick} /></p>
    <div id="hours" ref={box}><VizTheme tokens={{ typography: { scale: String(scale) } }}>
      <VizBar viewId="hours" field="part" label="Planned to leave" ariaLabel="Late flights by the time of day they were planned to leave" width={width} height={170 * scale}
        data={bars(here)} highlight={bars(here.filter(({ handed }) => handed! > 0))}
        measurement={{ statistic: 'Late flights', unit: 'flights', scope: airport === undefined ? 'all airports' : `from ${nameOf(airport)}`, window: '6 July 2026' }}
        selection={selectionForView(state.selections, HOURS)} locate={locators.get(HOURS)} onEmit={(emission) => void view.emit(HOURS, emission)} />
    </VizTheme></div>
    <p><i className="key full" /> the plane came in late, <i className="key pale" /> only its own delay</p>
    <h3>{count(rows.length, 'late flight')}{shownWords(asked)}{listed.length < rows.length && `. The ${MOST} with the longest delays:`}</h3>
    <ol className="late">{listed.map((one) => <li key={one.flight}>
      <button type="button" data-flight={one.flight} onClick={() => void ask(one.flight)}>
        <b>{one.planned}</b> <span>{airport === undefined && `${nameOf(one.from)} `}→ {nameOf(one.to)}</span> <b>{lateWords(one.late)}</b> <small>{handedPart(one)}</small>
      </button>
    </li>)}</ol>
  </>;
}
