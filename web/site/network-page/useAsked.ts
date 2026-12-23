import { useState } from 'react';
import type { SessionView } from 'vizfootprint/ui';
import type { Script, ScriptedAgent } from './agent';

/** A question the scripted agent answers on the charts. */
export interface Question {
  readonly ask: string;
  readonly script: Script;
  /** The answer in words, made from the tables. */
  readonly answer: () => string;
}

/** What a person asked, and what the agent found. An answer stands while the page is at the step it was given at. */
export function useAsked(agent: ScriptedAgent, view: SessionView, cursor: string | null) {
  const [run, setRun] = useState<{ readonly of: string }>();
  const [told, setTold] = useState<{ readonly at: string | null; readonly words: string }>();
  const ask = async ({ ask, script, answer }: Question) => {
    // the same question again is another run, and the end of the first one is not the end of the second
    const mine = { of: ask };
    setRun(mine);
    if (await agent.play(script)) setTold({ at: view.getState().cursor, words: answer() });
    setRun((now) => (now === mine ? undefined : now));
  };
  return { asked: run?.of, answer: told?.at === cursor ? told?.words : undefined, ask };
}
