/**
 * A scripted agent. No model is called: a script makes the tool calls a model would make, so it answers the same way
 * every time. An arrow goes to each mark before it presses it, and every step says why it was taken.
 *
 * A PERSON COMES FIRST. A press, a step back or Stop ends what the agent is doing. What it has done so far stays.
 */
import { vizAsTools } from 'vizfootprint';
import type { SessionView } from 'vizfootprint/ui';
import { createPointer, onScreen, type Placement, type ViewOnScreen } from 'vizfootprint/ui/pointer';

/** One press, as the tool takes it: it picks a value, or it follows the lines from one place. */
export type Press = {
  readonly viewId: string;
  readonly field: string;
  /** Why it is made. It is kept with the step. */
  readonly intent: string;
} & ({ readonly value: unknown } | { readonly seed: unknown; readonly walk: { readonly derivation: 'upstream' | 'downstream' } });
/** A script asks for one press after another. */
export type Script = (press: (one: Press) => Promise<void>) => Promise<void>;

type Session = Parameters<typeof vizAsTools>[0];
interface Landed {
  readonly ok: boolean;
  readonly commit?: { readonly id: string; readonly parent: string | null };
}
class Stopped extends Error {}

/** Two frames: one for React to draw the new state, one for the browser to lay it out. */
const drawn = () => new Promise<void>((done) => { requestAnimationFrame(() => requestAnimationFrame(() => done())); });
/** Long enough to see what a step changed, before the arrow leaves for the next. */
const seen = () => new Promise<void>((done) => { setTimeout(done, 400); });

/**
 * `where` says on which chart a press is shown, and the library finds the mark in it. For a walk the library knows no
 * mark to press, so there `where` names the place itself.
 */
export function scriptedAgent(session: Session, view: SessionView, where: (press: Press) => ViewOnScreen | Placement | undefined) {
  const pointer = createPointer(), tools = vizAsTools(session, { as: 'agent' });
  let turn: { at: string | null; readonly stop: AbortController } | undefined;
  let chart: ViewOnScreen | undefined;
  const shown = onScreen(tools, { pointer, views: () => chart, signal: () => turn?.stop.signal });
  const stop = () => { turn?.stop.abort(); pointer.clear(); };
  const unwatch = view.subscribe(() => { if (turn && view.getState().cursor !== turn.at) stop(); });

  return {
    /** Runs a script to its end. False when a person ended it on the way, or a step was refused. */
    async play(script: Script): Promise<boolean> {
      stop();
      const mine = turn = { at: view.getState().cursor, stop: new AbortController() };
      const { signal } = mine.stop;
      try {
        await script(async (one) => {
          if (signal.aborted) throw new Stopped();
          const at = where(one), act = ['viz.dispatch', { verb: 'select', ...one }] as const;
          chart = at && 'locate' in at ? at : undefined;
          // the answer is missing when a person stopped it on the way
          const answer = at && 'target' in at ? (await pointer.play(at, () => tools.call(...act), { signal })).answer : await shown.call(...act);
          const { ok, commit } = (answer ?? { ok: false }) as Landed;
          // a step is the agent's own when it was added right after the last one. Anything else means that a person was faster
          const own = ok && commit?.parent === mine.at;
          if (own) mine.at = commit!.id;
          await view.refresh();
          await drawn();
          if (own) await seen();
          if (!own || signal.aborted) throw new Stopped();
        });
        return true;
      } catch (error) {
        if (error instanceof Stopped) return false;
        throw error;
      } finally {
        if (turn === mine) { turn = undefined; pointer.clear(); }
      }
    },
    stop,
    dispose() { stop(); unwatch(); pointer.dispose(); },
  };
}
export type ScriptedAgent = ReturnType<typeof scriptedAgent>;
