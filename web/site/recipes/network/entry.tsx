import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { useSessionView } from 'vizfootprint/ui';
import { historyActions, timeTravelOf } from 'vizfootprint/ui/history';
import 'vizfootprint/ui/styles.css';
import './style.css';
import { ChartMap } from './ChartMap';
import { tools, type ToolName } from './drawings';
import { OwnMap, type Said } from './OwnMap';
import { Code, Found, History } from './panels';
import { placements, type PlacementName } from './places';
import { planOf } from './plan';
import { held, openCafe, views, type Cafe, type Direction } from './session';
import { lines, things } from './shop';
import { stepAt, steps } from './steps';
import { pickWords, walkWords } from './words';

const onHash = (listen: () => void) => { window.addEventListener('hashchange', listen); return () => window.removeEventListener('hashchange', listen); };

/** Bring what the keyboard is on into view, and say if it is on anything. */
function showKeyboard() {
  const here = document.querySelector('.map [data-here]');
  here?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return !!here;
}

/** The room there is for the map, and the size of text a person asked for: 1 is 16 pixels. */
function useRoom() {
  const room = useRef<HTMLDivElement>(null), rem = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<{ readonly room: number; readonly em: number }>();
  useEffect(() => {
    const measure = () => setSize({ room: Math.floor(room.current!.clientWidth), em: rem.current!.offsetWidth / 160 });
    const observer = new ResizeObserver(measure);
    observer.observe(room.current!);
    observer.observe(rem.current!);
    return () => observer.disconnect();
  }, []);
  return { room, rem, size };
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
  const { explore } = timeTravelOf(state);
  const { onStepBack, onStepForward } = historyActions(view);
  const [placement, setPlacement] = useState<PlacementName>('layers');
  const [moves, setMoves] = useState(0);
  const [tool, setTool] = useState<ToolName>('d3');
  const [said, setSaid] = useState<Said>();
  const [note, setNote] = useState('');
  const { room, rem, size } = useRoom();
  const placed = placements[step.address === 'place' ? placement : 'layers'];
  const plan = useMemo(() => size && planOf(placed, size.room, size.em), [size, placed]);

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
  const ask = (derivation: Direction) => {
    const mark = plan!.picture.nodes.find(({ key }) => key === from)!;
    return act({ kind: 'walk', mark: { node: mark.node }, walk: { derivation } }, plan!.picture);
  };
  const asked = (derivation: Direction) => walk?.derivation === derivation && walk.seed === from;
  const told = said?.step === state.cursor ? said.words : '';
  const next = steps[steps.indexOf(step) + 1];
  // on a phone the thing in question may stand outside the window on the map. What the keyboard is on comes first
  useEffect(() => {
    if (showKeyboard()) return;
    const at = plan?.picture.nodes.find(({ key }) => key === from);
    const box = room.current!;
    if (at && (at.x - plan!.box.width < box.scrollLeft || at.x + plan!.box.width > box.scrollLeft + box.clientWidth)) box.scrollLeft = at.x - box.clientWidth / 2;
  }, [plan, from, room]);
  // the bar stands over the end of the window, so what the keyboard is on comes to rest above it, however high it is
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--bar', `${bar.current!.offsetHeight}px`);
      showKeyboard();
    });
    observer.observe(bar.current!);
    return () => observer.disconnect();
  }, []);
  const wide = !!plan && plan.width > size!.room;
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

        {wide && <p className="wider">The map is wider than this screen. Move it sideways to see the rest.</p>}
        {/* the chart of the library counts the lines behind its boxes on the map itself, where a phone may not show it */}
        {step.address === 'draw' ? !!plan?.picture.counts.edgesBehindNodes && <p className="wider">Lines that run behind a box: {plan.picture.counts.edgesBehindNodes}.</p>
          : wide && note && <p className="wider">{note}</p>}
        <div className={wide ? 'room wide' : 'room'} ref={room}>
          {plan && (step.address === 'draw'
            ? <OwnMap cafe={cafe} state={state} plan={plan} draw={tools[tool].draw} title={title} say={setSaid} />
            : <ChartMap cafe={cafe} state={state} plan={plan} title={title} note={setNote} />)}
        </div>
        <span className="rem" ref={rem} />

        <div className="bar" ref={bar}>
          <p id="now" role="status">{pickWords(picked, pickedLines)}{walk && ` ${walkWords(walk)}`}</p>
          <div className="asks" role="group" aria-label={from ? `Ask about ${from}` : 'Pick one thing to ask about it'}>
            <button disabled={!from} aria-pressed={asked('upstream')} onClick={() => void ask('upstream')}>What leads here</button>
            <button disabled={!from} aria-pressed={asked('downstream')} onClick={() => void ask('downstream')}>What this reaches</button>
          </div>
          <div className="moves">
            <span id="at">{explore.at === null ? 'No step' : `Step ${explore.at} of ${explore.bars.length}`}</span>
            <button disabled={explore.back === null} onClick={() => void onStepBack()}>← Back</button>
            <button disabled={explore.forward === null} onClick={() => void onStepForward()}>Forward →</button>
            <button disabled={!state.selections.length} onClick={() => void act({ kind: 'clear' })}>Let go</button>
          </div>
        </div>
        {step.address === 'draw' && <p id="said"><strong>Read aloud:</strong> <span role="status">{told}</span>{!told && 'Go to the map with the Tab key, and move with the arrow keys.'}</p>}
        <p className="keys"><strong>Keys:</strong> Tab to the map, arrow keys to move along the lines, Enter to pick, Alt and Enter (Option on a Mac) for what a thing reaches, Delete to let go. The library says node for a box and edge for a line.</p>
      </section>

      <div className="side">
        {step.address === 'place' && <Code {...placed}>The code that places it</Code>}
        {step.address === 'draw' && <Code {...tools[tool]}>The code that draws it</Code>}
        <History cafe={cafe} state={state} />
        <Found walk={walk} />
      </div>
    </div>

    {next && <p><a className="next" href={`#${next.address}`}>Next: {next.name} →</a></p>}
    <footer>Example data. Everything runs in this page, and reloading starts over. <a href="https://github.com/footprintjs/vizfootprint-demos/blob/main/web/site/recipes/network/README.md">How this page is built</a></footer>
  </main>;
}

const root = createRoot(document.getElementById('root')!);
void openCafe().then((cafe) => root.render(<Page cafe={cafe} />));
