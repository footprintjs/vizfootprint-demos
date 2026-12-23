import { useMemo, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { useSessionView } from 'vizfootprint/ui';
import 'vizfootprint/ui/styles.css';
import '../network-page/look.css';
import './style.css';
import { Ask } from '../network-page/Ask';
import { History, Moves } from '../network-page/History';
import { Stop } from '../network-page/Stop';
import { useAsked } from '../network-page/useAsked';
import { useCentre } from '../network-page/useCentre';
import { useLarger } from '../network-page/useLarger';
import { useRoom } from '../network-page/useRoom';
import { questionsOn } from './guide';
import { boxesOf, FIRST, heldBy, packageIn, packageOf, packages, retrievedAt, roomOf } from './packages';
import { PackageMap } from './PackageMap';
import { About, Years } from './panels';
import { map, openInstall, type Install } from './session';
import { dayWords, nowWords, oldest, stepWords } from './words';

const day = dayWords(retrievedAt.slice(0, 10)), all = roomOf(packages.map(({ name }) => name));

function Page({ install }: { readonly install: Install }) {
  const { view, maps, agent } = install;
  const state = useSessionView(view);
  const open = useSyncExternalStore(maps.subscribe, maps.getState);
  const { room, rem, bar, size } = useRoom();
  const larger = useLarger();
  const questions = useMemo(() => questionsOn(install), [install]);
  const { asked, answer, ask } = useAsked(agent, view, state.cursor);
  const path = useMemo(() => (open.status === 'ready' ? open.map.path.map(String) : []), [open]);
  const own = state.selections.find(({ viewId, value }) => viewId === map.nodes && value !== null);
  const picked = own?.field === 'place' ? String(own.value) : undefined;
  const named = picked ?? packageIn(path.at(-1));
  useCentre(`[data-node="${named}"]`, [named, path, size?.room]);
  const onMap = packages.map(({ name }) => name).filter((name) => path.every((box) => boxesOf(name).includes(box)));

  return <main>
    <header>
      <p className="eyebrow">{FIRST} {packageOf(FIRST).version}, as npm installed it on {day}</p>
      <h1>You install one package. What else comes with it?</h1>
      <ul className="numbers">
        <li><b>1</b> you asked for</li>
        <li><b>{heldBy(FIRST).length}</b> came with it</li>
        <li><b>{(all.bytes / 1e6).toFixed(1)} MB</b> {all.unsaid ? `or more on your disk: ${all.unsaid} state no size` : 'on your disk'}</li>
        <li><b>{oldest().year}</b> is the oldest</li>
      </ul>
    </header>
    <section className="ask" aria-labelledby="ask">
      <h2 id="ask">Ask</h2>
      <div className="asks">{questions.map((one) => <Ask key={one.ask} pressed={asked === one.ask} onPress={() => ask(one)}>{one.ask}</Ask>)}</div>
      <p>A scripted agent goes to the answer on the map. No model is called.</p>
    </section>
    <section className="card" aria-label="Map">
      <p className="lead">A box holds what is only there because of it. Press one to open it.{larger && ' The map is larger than its frame: move it to see the rest.'}</p>
      <div ref={room} id="map" className="map">
        {size && <PackageMap install={install} open={open} path={path} state={state} total={roomOf(onMap).bytes} width={size.room} height={Math.max(380 * size.em, Math.min(size.high - 60 * size.em, 640 * size.em))} em={size.em} />}
      </div>
      <span className="rem" ref={rem} />
      <div className="bar" ref={bar}>
        <p id="now" role="status">{asked ? 'The agent is on its way to the answer.' : answer ?? nowWords(picked, path.at(-1))}</p>
        <div className="moves"><Moves view={view} state={state} /><Stop on={asked !== undefined} onPress={agent.stop} /></div>
      </div>
    </section>
    <div className="cards">
      <About name={named} />
      <Years install={install} state={state} inside={new Set(picked === undefined ? onMap : [picked])} scope={picked ?? 'what is on the map'} em={size?.em ?? 1} />
      <History view={view} state={state} words={stepWords} />
    </div>
    <footer>
      <p><strong>Keys:</strong> Tab to the map, arrow keys to move along the lines, Enter to open a box or to pick a package, Alt and Up (Option on a Mac) for the map above, Delete to let go. The library says node for a box and edge for a line.</p>
      <p>From the public npm registry, asked on {day}. Neither npm nor the authors of these packages made this page. <a href="https://github.com/footprintjs/vizfootprint-demos/blob/main/web/site/install/README.md">How this page is built</a></p>
    </footer>
  </main>;
}

const install = openInstall();
void install.view.refresh().then(() => createRoot(document.getElementById('root')!).render(<Page install={install} />));
