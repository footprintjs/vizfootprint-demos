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
  const [asked, setAsked] = useState<string>();
  const [told, setTold] = useState<{ readonly at: string | null; readonly words: string }>();
  const ask = async ({ ask, script, answer }: Question) => {
    setAsked(ask);
    if (await agent.play(script)) setTold({ at: view.getState().cursor, words: answer() });
    setAsked((now) => (now === ask ? undefined : now));
  };
  return { asked, answer: told?.at === cursor ? told?.words : undefined, ask };
}
