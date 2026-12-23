/** Where a person is in the history: two buttons under the map, and all of it beside the map. */
import { useEffect, useRef } from 'react';
import type { CommitView, SessionView, SessionViewState } from 'vizfootprint/ui';
import { historyActions } from 'vizfootprint/ui/history';
import { Ask } from './Ask';
import { stepBefore, travelOf } from './steps';

interface Props {
  readonly view: SessionView;
  readonly state: SessionViewState;
}
const writers = { person: 'you', system: 'this page', agent: 'an assistant', unknown: 'not known' } as const;

export function Moves({ view, state }: Props) {
  const { explore } = travelOf(state);
  const { onStepBack, onStepForward } = historyActions(view, explore);
  return <>
    <span id="at">{explore.at === null ? 'No step' : `Step ${explore.at} of ${explore.bars.length}`}</span>
    <Ask off={explore.back === null} onPress={onStepBack}>← Back</Ask>
    <Ask off={explore.forward === null} onPress={onStepForward}>Forward →</Ask>
  </>;
}

/** `words` tells one step. `before` is the step before it on the same layer. */
export function History({ view, state, words }: Props & { readonly words: (step: CommitView, before: CommitView | undefined) => string }) {
  const { explore } = travelOf(state);
  const list = useRef<HTMLOListElement>(null);
  // after a plain Back the steps ahead are still in the list above, so they are no path of their own yet
  const others = state.paths.list.filter(({ active, tip }) => !active && !explore.bars.some(({ id }) => id === tip));
  const wordsAt = (id: string) => {
    const step = state.commits.find((one) => one.id === id)!;
    return words(step, stepBefore(state.commits, step));
  };
  useEffect(() => {
    const [box, now] = [list.current!, list.current!.querySelector<HTMLElement>('[aria-current]')];
    if (now) box.scrollTop = now.offsetTop - (box.clientHeight - now.offsetHeight) / 2;
  }, [state.cursor]);

  return <section className="card" aria-labelledby="history">
    <h2 id="history">History</h2>
    {!explore.bars.length && <p>Every step is kept here, yours and the agent’s.</p>}
    <ol className="history" ref={list}>
      {explore.bars.map((bar) => <li key={bar.id}>
        <button type="button" className={bar.ahead ? 'ahead' : undefined} aria-current={bar.cursor ? 'step' : undefined} onClick={() => void view.seek(bar.id)}>
          <small>{bar.position}</small> {wordsAt(bar.id)} <small>by {writers[bar.writer]}</small>
        </button>
      </li>)}
    </ol>
    {state.viewingPast && <p>You are at an earlier step. Press something on the map, and a new path starts here. The later steps are kept.</p>}
    {others.length > 0 && <p>You went back and then did something else. The steps you left are kept.{' '}
      {others.map(({ name, tip }) => <button type="button" key={name} onClick={() => void view.switchPath(name)}>Return to “{wordsAt(tip)}”</button>)}
    </p>}
  </section>;
}
