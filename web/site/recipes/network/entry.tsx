import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { useSessionView } from 'vizfootprint/ui';
import { historyActions } from 'vizfootprint/ui/history';
import 'vizfootprint/ui/styles.css';
import './style.css';
import { ChartMap } from './ChartMap';
import { tools, type ToolName } from './drawings';
import { InsideMap } from './InsideMap';
import { showKeyboard } from './keyboard';
import { OwnMap, type Said } from './OwnMap';
import { Code, Faults, Found, History } from './panels';
import { placements, type PlacementName } from './places';
import { boxOf, named, planOf } from './plan';
import { held, inside, openCafe, travelOf, views, type Cafe, type Direction } from './session';
import { lines, things } from './shop';
import { stepAt, steps } from './steps';
import { insideWords, pickWords, walkWords } from './words';

const onHash = (listen: () => void) => { window.addEventListener('hashchange', listen); return () => window.removeEventListener('hashchange', listen); };

/** The room there is for the map in a window, above the bar, and the size of text a person asked for: 1 is 16 pixels. */
function useRoom() {
  const room = useRef<HTMLDivElement>(null), rem = useRef<HTMLSpanElement>(null), bar = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ readonly room: number; readonly high: number; readonly em: number }>();
  useEffect(() => {
    const measure = () => {
      const { offsetHeight } = bar.current!;
      setSize({ room: Math.floor(room.current!.clientWidth), high: innerHeight - offsetHeight, em: rem.current!.offsetWidth / 160 });
      // the bar stands over the end of the window, so what the keyboard is on comes to rest above it, however high it is
      document.documentElement.style.setProperty('--bar', `${offsetHeight}px`);
      showKeyboard();
    };
    const observer = new ResizeObserver(measure);
    for (const { current } of [room, rem, bar]) observer.observe(current!);
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
  return { room, rem, bar, size };
}

function Choice<Name extends string>({ label, from, value, onChange }: {
  readonly label: string; readonly from: Readonly<Record<Name, { readonly title: string }>>; readonly value: Name; readonly onChange: (name: Name) => void;
}) {
  return <div className="choice" role="group" aria-label={label}>
    {(Object.keys(from) as Name[]).map((name) =>
      <button key={name} aria-pressed={name === value} onClick={() => onChange(name)}>{from[name].title}</button>)}
  </div>;
}

function Page({ cafe }: { readonly cafe: Cafe }) {
  const { view, act } = cafe;
  const step = stepAt(useSyncExternalStore(onHash, () => location.hash));
  const state = useSessionView(view);
  const { explore } = travelOf(state);
  const { onStepBack, onStepForward } = historyActions(view, explore);
  const [placement, setPlacement] = useState<PlacementName>('layers');
  const [moves, setMoves] = useState(0);
  const [tool, setTool] = useState<ToolName>('d3');
  const [said, setSaid] = useState<Said>();
  const [more, setMore] = useState(false);
  const { room, rem, bar, size } = useRoom();
  const placed = placements[step.address === 'place' ? placement : 'layers'];
  const box = useMemo(() => size && boxOf(size.room, size.em, placed.rowOf ? 1 : 0), [size?.room, size?.em, placed]);
  const plan = useMemo(() => box && step.address === 'draw' ? planOf(placed.layout, box) : undefined, [box, placed, step]);

  // a new step begins at its question, also for a person who listens
  const question = useRef<HTMLHeadingElement>(null), shown = useRef(step);
  useEffect(() => {
    document.title = `${step.name} · VizFootprint`;
    if (shown.current !== step) question.current!.focus();
    shown.current = step;
  }, [step]);

  const picked = held(state.selections, views.nodes).picked, pickedLines = held(state.selections, views.edges).picked;
  const { walk } = held(state.selections, views.edges);
  // the walk goes on from the thing that is picked. With none picked it starts where the last walk did
  const from = picked.length === 1 ? String(picked[0]) : picked.length ? undefined : walk?.seed;
  const ask = (derivation: Direction) => act({ kind: 'walk', mark: { node: named.nodes.findIndex(({ key }) => key === from) }, walk: { derivation } }, named);
  const asked = (derivation: Direction) => walk?.derivation === derivation && walk.seed === from;
  const told = said?.step === state.cursor ? said.words : '';
  const next = steps[steps.indexOf(step) + 1];
  // on a phone the thing in question may stand outside the window on the map. What the keyboard is on comes first
  useEffect(() => {
    const thing = document.querySelector('.map [data-asked]');
    if (!thing || showKeyboard()) return;
    const frame = thing.closest('.room, .vzf-net-scroll')!, [at, seen] = [thing.getBoundingClientRect(), frame.getBoundingClientRect()];
    if (at.left < seen.left || at.right > seen.right) frame.scrollLeft += at.left + at.width / 2 - seen.left - seen.width / 2;
  }, [box, step, from]);
  useEffect(() => {
    const frame = document.querySelector('.room, .vzf-net-scroll');
    setMore(!!frame && (frame.scrollWidth > frame.clientWidth + 1 || frame.scrollHeight > frame.clientHeight + 1));
  });

  // step 4 has a pick of its own
  const maps = useSyncExternalStore(cafe.maps.subscribe, cafe.maps.getState);
  const [department] = maps.status === 'ready' ? maps.map.path : [];
  const own = state.selections.find(({ viewId, value }) => viewId === inside.nodes && value !== null);
  const pickedPlace = own?.field === 'place' ? own.value : undefined, kind = held(state.selections, inside.edges).picked[0];
  const goesInside = step.address === 'inside';
  const title = 'What supplies what in the café';

  return <main>
    <header>
      <p className="eyebrow">An invented café · {things.length} things, {lines.length} supply lines</p>
      <nav aria-label="Steps of this page"><ol>
        {steps.map(({ address, name }, i) => <li key={address}>
          <a href={`#${address}`} aria-current={address === step.address ? 'step' : undefined}><span>{i + 1}</span> {name}</a>
        </li>)}
      </ol></nav>
      <h1 ref={question} tabIndex={-1}>{step.question}</h1>
      <dl className="guide">
        <div><dt>Try</dt><dd>{step.attempt}</dd></div>
        <div><dt>Look at</dt><dd>{step.look}</dd></div>
      </dl>
    </header>

    <div className="stage">
      <section className="card" aria-label="Map">
        {step.address === 'place' && <div className="above">
          <Choice label="Arrangement" from={placements} value={placement} onChange={(name) => { if (name !== placement) { setPlacement(name); setMoves(moves + 1); } }} />
          <p id="moves" role="status">Moves of the map: <b>{moves}</b>. Steps in the history: <b>{explore.bars.length}</b>. A move is not a step, because it changes no answer.</p>
        </div>}
        {step.address === 'draw' && <div className="above"><Choice label="Drawn with" from={tools} value={tool} onChange={setTool} /></div>}

        {more && <p className="more">The map is larger than its frame. Move it to see the rest.</p>}
        <div ref={room}>
          {size && goesInside && <InsideMap cafe={cafe} state={state} maps={maps} width={size.room} height={Math.max(300, Math.min(size.high - 40, 760 * size.em))} em={size.em} title={title} />}
          {plan && <OwnMap cafe={cafe} state={state} plan={plan} draw={tools[tool].draw} title={title} asked={from} say={setSaid} />}
          {box && !plan && !goesInside && <ChartMap cafe={cafe} state={state} placement={placed} box={box} title={title} asked={from} />}
        </div>
        <span className="rem" ref={rem} />

        <div className="bar" ref={bar}>
          <p id="now" role="status">{goesInside ? insideWords(department === undefined ? undefined : String(department), pickedPlace, kind) : `${pickWords(picked, pickedLines)}${walk ? ` ${walkWords(walk)}` : ''}`}</p>
          {!goesInside && <div className="asks" role="group" aria-label={from ? `Ask about ${from}` : 'Pick one thing to ask about it'}>
            <button disabled={!from} aria-pressed={asked('upstream')} onClick={() => void ask('upstream')}>What leads here</button>
            <button disabled={!from} aria-pressed={asked('downstream')} onClick={() => void ask('downstream')}>What this reaches</button>
          </div>}
          <div className="moves">
            <span id="at">{explore.at === null ? 'No step' : `Step ${explore.at} of ${explore.bars.length}`}</span>
            <button disabled={explore.back === null} onClick={() => void onStepBack()}>← Back</button>
            <button disabled={explore.forward === null} onClick={() => void onStepForward()}>Forward →</button>
            {!goesInside && <button disabled={!picked.length && !pickedLines.length && !walk} onClick={() => void act({ kind: 'clear' })}>Let go</button>}
          </div>
        </div>
        {step.address === 'draw' && <p id="said"><strong>Read aloud:</strong> <span role="status">{told}</span>{!told && 'Go to the map with the Tab key, and move with the arrow keys.'}</p>}
        {goesInside && <p className="keys">An unbroken line stands for lines of both kinds. Only what you press is remembered, as a step in the history. Where the boxes stand is not: the chart finds the places again from the same rows. What you press in steps 1 to 3 is in the same history, and changes nothing on this map.</p>}
        <p className="keys"><strong>Keys:</strong> Tab to the map, arrow keys to move along the lines, {goesInside
          ? 'Enter to open a department or to pick a thing, Alt and Up (Option on a Mac) for the map above, Delete to let go.'
          : 'Enter to pick, Alt and Enter (Option on a Mac) for what a thing reaches, Delete to let go.'} The library says node for a box and edge for a line.</p>
      </section>

      <div className="side">
        {step.address === 'place' && <Code {...placed}>The code that places it</Code>}
        {step.address === 'draw' && <Code {...tools[tool]}>The code that draws it</Code>}
        {goesInside && <Faults cafe={cafe} state={state} where={pickedPlace === undefined ? department as string | undefined : String(pickedPlace)} />}
        <History cafe={cafe} state={state} />
        {!goesInside && <Found walk={walk} />}
      </div>
    </div>

    {next && <p><a className="next" href={`#${next.address}`}>Next: {next.name} →</a></p>}
    <footer>Example data. Everything runs in this page, and reloading starts over. <a href="https://github.com/footprintjs/vizfootprint-demos/blob/main/web/site/recipes/network/README.md">How this page is built</a></footer>
  </main>;
}

const root = createRoot(document.getElementById('root')!);
void openCafe().then((cafe) => root.render(<Page cafe={cafe} />));
