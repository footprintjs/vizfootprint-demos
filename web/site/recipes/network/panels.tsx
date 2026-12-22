/** What stands beside the map: what is on it now, the history, and the code. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SessionViewState } from 'vizfootprint/ui';
import { stepBefore, travelOf, type Cafe, type Walk } from './session';
import type { Fault } from './shop';
import { faultWords, reachedBy, stepWords, walkWords } from './words';

/** A button that says when there is nothing to press, and stays under the keyboard. A `disabled` one would drop the focus. */
export function Ask({ off, pressed, onPress, children }: { readonly off: boolean; readonly pressed?: boolean; readonly onPress: () => unknown; readonly children: ReactNode }) {
  return <button aria-disabled={off || undefined} aria-pressed={pressed} onClick={() => { if (!off) void onPress(); }}>{children}</button>;
}

export function Found({ walk }: { readonly walk: Walk | undefined }) {
  const names = walk ? reachedBy(walk) : [];
  if (!walk) return null;
  return <section className="card" aria-labelledby="found">
    <h2 id="found">{walkWords(walk)}</h2>
    {names.length > 0 && <ul className="names">{names.map((name) => <li key={name}>{name}</li>)}</ul>}
  </section>;
}

/** What is broken in the part of the map that is open. `where` is a department or a thing. */
export function Faults({ cafe, state, where }: { readonly cafe: Cafe; readonly state: SessionViewState; readonly where: string | undefined }) {
  const [found, setFound] = useState<{ readonly where: string | undefined; readonly list?: readonly Fault[] }>();
  useEffect(() => {
    let current = true;
    const show = (list?: readonly Fault[]) => { if (current) setFound({ where, list }); };
    // a list that could not be read is said, and never shown as "no open fault"
    cafe.openFaults().then(show, () => show());
    return () => { current = false; };
  }, [cafe, state.selections, where]);
  if (!found) return null;
  const { list } = found;
  return <section className="card" aria-labelledby="faults">
    <h2 id="faults">{list ? faultWords(list.length, found.where) : 'The faults could not be read.'}</h2>
    {!!list?.length && <ul className="faults">{list.map(({ fault, place }) => <li key={fault}><b>{fault}</b> {place}</li>)}</ul>}
  </section>;
}

const writers = { person: 'you', system: 'this page', agent: 'an assistant', unknown: 'not known' } as const;

export function History({ cafe: { view }, state }: { readonly cafe: Cafe; readonly state: SessionViewState }) {
  const { explore } = travelOf(state);
  const list = useRef<HTMLOListElement>(null);
  // after a plain Back the steps ahead are still in the list above, so they are no path of their own yet
  const others = state.paths.list.filter(({ active, tip }) => !active && !explore.bars.some(({ id }) => id === tip));
  const wordsAt = (id: string) => {
    const step = state.commits.find((one) => one.id === id)!;
    return stepWords(step, stepBefore(state.commits, step));
  };
  useEffect(() => {
    const [box, now] = [list.current!, list.current!.querySelector<HTMLElement>('[aria-current]')];
    if (now) box.scrollTop = now.offsetTop - (box.clientHeight - now.offsetHeight) / 2;
  }, [state.cursor]);

  return <section className="card" aria-labelledby="history">
    <h2 id="history">History</h2>
    <ol className="history" ref={list}>
      {explore.bars.map((bar) => <li key={bar.id}>
        <button className={bar.ahead ? 'ahead' : undefined} aria-current={bar.cursor ? 'step' : undefined} onClick={() => void view.seek(bar.id)}>
          <small>{bar.position}</small> {wordsAt(bar.id)} <small>by {writers[bar.writer]}</small>
        </button>
      </li>)}
    </ol>
    {state.viewingPast && <p>You are at an earlier step. Press something on the map, and a new path starts here. The later steps are kept.</p>}
    {others.length > 0 && <p>You went back and then did something else. The steps you left are kept.{' '}
      {others.map(({ name, tip }) => <button key={name} onClick={() => void view.switchPath(name)}>Return to “{wordsAt(tip)}”</button>)}
    </p>}
  </section>;
}

const SOURCE = 'https://github.com/footprintjs/vizfootprint-demos/blob/main/web/site/recipes/network/';

export function Code({ file, code, children }: { readonly file: string; readonly code: string; readonly children: string }) {
  return <section className="card" aria-labelledby="code">
    <h2 id="code">{children}</h2>
    <p><a href={SOURCE + file}>{file}</a> as it runs here, all {code.trimEnd().split('\n').length} lines of it.</p>
    <pre tabIndex={0} role="region" aria-label={file}><code>{code.trimEnd()}</code></pre>
  </section>;
}
