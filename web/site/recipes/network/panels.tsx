/** What stands beside the map: what is on it now, the history, and the code. */
import { useEffect, useRef } from 'react';
import type { SessionViewState } from 'vizfootprint/ui';
import { timeTravelOf } from 'vizfootprint/ui/history';
import type { Cafe, Walk } from './session';
import { reachedBy, stepWords, walkWords } from './words';

export function Found({ walk }: { readonly walk: Walk | undefined }) {
  const names = walk ? reachedBy(walk) : [];
  if (!walk) return null;
  return <section className="card" aria-labelledby="found">
    <h2 id="found">{walkWords(walk)}</h2>
    {names.length > 0 && <ul className="names">{names.map((name) => <li key={name}>{name}</li>)}</ul>}
  </section>;
}

const writers = { person: 'you', system: 'this page', agent: 'an assistant', unknown: 'not known' } as const;

export function History({ cafe: { view }, state }: { readonly cafe: Cafe; readonly state: SessionViewState }) {
  const { explore } = timeTravelOf(state);
  const list = useRef<HTMLOListElement>(null);
  const others = state.paths.list.filter(({ active }) => !active);
  useEffect(() => {
    const [box, now] = [list.current!, list.current!.querySelector<HTMLElement>('[aria-current]')];
    if (now) box.scrollTop = now.offsetTop - (box.clientHeight - now.offsetHeight) / 2;
  }, [state.cursor]);

  return <section className="card" aria-labelledby="history">
    <h2 id="history">History</h2>
    <ol className="history" ref={list}>
      {explore.bars.map((bar) => <li key={bar.id}>
        <button className={bar.ahead ? 'ahead' : undefined} aria-current={bar.cursor ? 'step' : undefined} onClick={() => void view.seek(bar.id)}>
          <small>{bar.position}</small> {stepWords(state.commits.find(({ id }) => id === bar.id)!)} <small>by {writers[bar.writer]}</small>
        </button>
      </li>)}
    </ol>
    {state.viewingPast && <p>You are at an earlier step. Press something on the map, and a new path starts here. The later steps are kept.</p>}
    {others.length > 0 && <p>{others.length === 1 ? 'Another path is kept.' : `${others.length} other paths are kept.`}{' '}
      {others.map(({ name }) => <button key={name} onClick={() => void view.switchPath(name)}>Go to {name}</button>)}{' '}
      The path “main” is the first one. Another path has the name of the press that began it.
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
