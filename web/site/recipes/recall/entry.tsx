import { useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { useSessionView } from 'vizfootprint/ui';
import 'vizfootprint/ui/styles.css';
import '../../network-page/look.css';
import './style.css';
import { Ask } from '../../network-page/Ask';
import { History, Moves } from '../../network-page/History';
import { Stop } from '../../network-page/Stop';
import { useAsked } from '../../network-page/useAsked';
import { useLarger } from '../../network-page/useLarger';
import { useRoom } from '../../network-page/useRoom';
import { kinds, places, reports } from './chain';
import { ChainMap } from './ChainMap';
import { foundBy, walkNow } from './found';
import { questionsOn } from './guide';
import { Shelves, Source } from './panels';
import { openRecall, type Direction, type Recall } from './session';
import { listed, nowWords, stepWords } from './words';

const numbers = listed(kinds.map(({ kind, title }) => `${places.filter((one) => one.kind === kind).length} ${title.toLowerCase()}`));

function Page({ recall }: { readonly recall: Recall }) {
  const { view, agent } = recall;
  const state = useSessionView(view);
  const { room, rem, bar, size } = useRoom();
  const larger = useLarger();
  const questions = useMemo(() => questionsOn(recall), [recall]);
  const { asked, ask } = useAsked(agent, view, state.cursor);
  const walk = walkNow(state), found = useMemo(() => foundBy(state), [state]);
  const turn = (to: Direction) => walk && recall.ask(walk.seed, to);

  return <main>
    <header>
      <p className="eyebrow">An invented salad maker: {numbers}</p>
      <h1>One bad batch. Who got it?</h1>
      <p className="lead">Guests fell sick at {listed(reports)}. Follow the salad back to where it began, and then on to every shop that sells it.</p>
    </header>
    <section className="ask" aria-labelledby="ask">
      <h2 id="ask">Ask</h2>
      <div className="asks">{questions.map((one) => <Ask key={one.ask} pressed={asked === one.ask} onPress={() => ask(one)}>{one.ask}</Ask>)}</div>
      <p>A scripted agent presses the map for you. No model is called.</p>
    </section>
    <section className="card" aria-label="Map">
      {larger && <p className="more">The map is larger than its frame: move it to see the rest.</p>}
      <div className="room"><div ref={room} id="map" className="map">
        {size && <ChainMap recall={recall} state={state} room={size.room} em={size.em} title="Where the salad goes" />}
      </div></div>
      <span className="rem" ref={rem} />
      <div className="bar" ref={bar}>
        <p id="now" role="status">{asked ? 'The agent is on its way to the answer.' : nowWords(walk, found)}</p>
        <div className="asks" role="group" aria-label={walk ? `Ask about ${walk.seed}` : 'Press a place to ask about it'}>
          <Ask off={!walk} pressed={walk?.derivation === 'upstream'} onPress={() => turn('upstream')}>What leads here</Ask>
          <Ask off={!walk} pressed={walk?.derivation === 'downstream'} onPress={() => turn('downstream')}>Who gets it</Ask>
        </div>
        <div className="moves"><Moves view={view} state={state} /><Stop on={asked !== undefined} onPress={agent.stop} /></div>
      </div>
    </section>
    <div className="cards">
      <Source found={found} />
      <Shelves recall={recall} walk={walk} em={size?.em ?? 1} />
      <History view={view} state={state} words={stepWords} />
    </div>
    <footer>
      <p><strong>Keys:</strong> Tab to the map, arrow keys to move along the lines, Enter to ask, Alt and Enter (Option on a Mac) for what leads to a place, Delete to let go. The library says node for a place and edge for a line.</p>
      <p>Example data. Everything runs in this page, and reloading starts over. <a href="https://github.com/footprintjs/vizfootprint-demos/blob/main/web/site/recipes/recall/README.md">How this page is built</a></p>
    </footer>
  </main>;
}

const recall = openRecall();
void recall.view.refresh().then(() => createRoot(document.getElementById('root')!).render(<Page recall={recall} />));
