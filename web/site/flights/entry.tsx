import { useEffect, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { useSessionView } from 'vizfootprint/ui';
import 'vizfootprint/ui/styles.css';
import '../network-page/look.css';
import './style.css';
import { Ask } from '../network-page/Ask';
import { History, Moves } from '../network-page/History';
import { Stop } from '../network-page/Stop';
import { useAsked } from '../network-page/useAsked';
import { useRoom } from '../network-page/useRoom';
import { useWidth } from '../network-page/useWidth';
import { handedOn } from './chain';
import { DayMap } from './DayMap';
import { Find } from './Find';
import { airports, lateOnes, planned, source } from './flights';
import { questionsOn } from './guide';
import { Ends, Meanings } from './panels';
import { PlaneDay } from './PlaneDay';
import { askedNow, openFlights, type Flights } from './session';
import { answerWords, nowWords, number, questionWords, stepWords } from './words';

function Page({ page }: { readonly page: Flights }) {
  const { view, agent, ask, letGo } = page;
  const state = useSessionView(view), asked = askedNow(state), { walk } = asked;
  const { room, rem, bar, size } = useRoom(), [box, wide] = useWidth(), em = size?.em ?? 1;
  const questions = useMemo(() => questionsOn(page), [page]);
  const agents = useAsked(agent, view, state.cursor);
  // the list and the day of a plane take turns in one place: its heading comes into view, and it takes the keyboard when the button that had it is gone
  const heading = useRef<HTMLHeadingElement>(null), asks = walk?.seed;
  useEffect(() => {
    if (document.activeElement === document.body && state.cursor !== null) heading.current!.focus({ preventScroll: true });
    if (asks !== undefined) heading.current!.scrollIntoView({ block: 'nearest' });
  }, [asks]);

  return <main>
    <header>
      <p className="eyebrow">United States, Monday, 6 July 2026: {number(planned)} flights, {airports.length} airports</p>
      <h1>Why was this flight late?</h1>
      <p className="lead">{number(lateOnes.length)} flights came in 15 minutes late or more. {number(handedOn.length)} of them lost time because their plane came in late. Choose one, and walk back to where its delay began.</p>
    </header>
    <section className="ask" aria-labelledby="ask">
      <h2 id="ask">Ask</h2>
      <div className="asks">{questions.map((one) => <Ask key={one.ask} pressed={agents.asked === one.ask} onPress={() => agents.ask(one)}>{one.ask}</Ask>)}</div>
      <p>A scripted agent presses the page for you. No model is called.</p>
    </section>
    <div className="two">
      <section className="card where" aria-label="Map">
        <div ref={room} id="map" className="map">{size && <DayMap page={page} state={state} asked={asked} room={size.room} em={em} />}</div>
        <span className="rem" ref={rem} />
        <div className="bar" ref={bar}>
          <p id="now" role="status">{agents.asked ? 'The agent is on its way to the answer.' : agents.answer ?? nowWords(asked)}</p>
          <div className="moves"><Moves view={view} state={state} /><Stop on={agents.asked !== undefined} onPress={agent.stop} /></div>
        </div>
      </section>
      <section className="card which" aria-labelledby="panel">
        <div ref={box}>
          <h2 id="panel" ref={heading} tabIndex={-1}>{walk ? questionWords(walk.seed, walk.derivation) : 'Find a flight'}</h2>
          {!walk ? <Find page={page} state={state} asked={asked} em={em} /> : <>
          <p id="answer" role="status">{answerWords(walk)}</p>
          <PlaneDay page={page} walk={walk} room={wide} em={em} />
          <div className="asks">
            <Ask pressed={walk.derivation === 'upstream'} onPress={() => ask(walk.seed, 'upstream')}>Why was it late?</Ask>
            <Ask pressed={walk.derivation === 'downstream'} onPress={() => ask(walk.seed, 'downstream')}>What came after it?</Ask>
            <button type="button" id="again" onClick={() => void letGo()}>Back to the list</button>
          </div>
        </>}</div>
      </section>
      <Ends />
    </div>
    <div className="cards"><Meanings /><History view={view} state={state} words={stepWords} /></div>
    <footer>
      <p><strong>Keys:</strong> Tab to a map, arrow keys to move along the lines, Enter to press, Delete to let go.</p>
      <p>Records: <a href={source.flights}>Bureau of Transportation Statistics, July 2026</a>. The bureau did not make or check this page. Everything runs in this page, and reloading starts over. <a href="https://github.com/footprintjs/vizfootprint-demos/blob/main/web/site/flights/README.md">How this page is built</a></p>
    </footer>
  </main>;
}

const page = openFlights();
void page.view.refresh().then(() => createRoot(document.getElementById('root')!).render(<Page page={page} />));
