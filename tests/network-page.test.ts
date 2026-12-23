/** What the pages about a network share, `web/site/network-page`: the turn of the scripted agent, and who ends it. The page about a bad batch lends its session. */
import type { SessionView } from 'vizfootprint/ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scriptedAgent, type Press, type Script, type ScriptedAgent } from '../web/site/network-page/agent';
import { travelOf } from '../web/site/network-page/steps';
import { map } from '../web/site/recipes/recall/chain';
import { openRecall, type Recall } from '../web/site/recipes/recall/session';

const about = (seed: string): Press => ({ viewId: map.edges, field: 'from', seed, walk: { derivation: 'upstream' }, intent: `ask about ${seed}` });
const both: Script = async (press) => { await press(about('Station')); await press(about('School')); };
/** Who asked about what, step by step. */
async function steps({ view }: Recall): Promise<readonly string[]> {
  await view.refresh();
  const state = view.getState();
  return travelOf(state).explore.bars.map(({ id, writer }) => `${writer} ${(state.commits.find((one) => one.id === id)!.value as { readonly seed: string }).seed}`);
}
/** The first step is there, and the agent waits a moment for a person to see it. */
const seen = (page: Recall) => vi.waitFor(async () => expect(await steps(page)).toHaveLength(1));

describe('the turn of the scripted agent', () => {
  let page: Recall, agent: ScriptedAgent;
  /** No chart is drawn here, so its presses go straight to the tool. */
  const agentOn = (view: SessionView) => scriptedAgent(page.session, view, () => undefined);
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (then: () => void) => setTimeout(then));
    page = openRecall();
    agent = agentOn(page.view);
  });
  afterEach(() => { agent.dispose(); page.agent.dispose(); vi.unstubAllGlobals(); });

  it('makes each press of its script as a step of its own, and says that it came to the end', async () => {
    expect(await agent.play(both)).toBe(true);
    expect(await steps(page)).toEqual(['agent Station', 'agent School']);
  });

  it('ends when a person presses something, and what was done stays', async () => {
    const turn = agent.play(both);
    await seen(page);
    await page.ask('Mill field');
    expect(await turn).toBe(false);
    expect(await steps(page)).toEqual(['agent Station', 'person Mill field']);
  });

  it('ends when a person was faster, also when the page has not heard of it yet', async () => {
    let told = page.view.getState();
    const listeners = new Set<() => void>();
    /** Hears of a step only when it is asked to look. */
    const late: SessionView = {
      ...page.view,
      getState: () => told,
      subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
      refresh: async () => { await page.view.refresh(); told = page.view.getState(); listeners.forEach((listener) => listener()); },
    };
    const behind = agentOn(late);
    let went = false;
    expect(await behind.play(async (press) => {
      await press(about('Station'));
      await page.ask('Mill field');
      await press(about('School'));
      went = true;
    })).toBe(false);
    expect(went).toBe(false);
    behind.dispose();
  });

  it('ends at Stop: no press comes after it, and no answer', async () => {
    expect(await agent.play(async (press) => {
      await press(about('Station'));
      agent.stop();
      await press(about('School'));
    })).toBe(false);
    expect(await steps(page)).toEqual(['agent Station']);
  });

  it('has no answer when Stop comes after its last press', async () => {
    const turn = agent.play((press) => press(about('Station')));
    await seen(page);
    agent.stop();
    expect(await turn).toBe(false);
  });

  it('ends when the session refuses a press', async () => {
    expect(await agent.play(async (press) => { await press({ ...about('Station'), viewId: 'no such chart' }); await press(about('School')); })).toBe(false);
    expect(await steps(page)).toEqual([]);
  });

  it('gives way to a turn that is asked for after it', async () => {
    const first = agent.play(both);
    await seen(page);
    const second = agent.play((press) => press(about('Market')));
    expect(await Promise.all([first, second])).toEqual([false, true]);
    expect(await steps(page)).toEqual(['agent Station', 'agent Market']);
  });

  it('gives way also between two presses, where a script waits for something of its own', async () => {
    let go: (() => void) | undefined;
    const first = agent.play(async (press) => {
      await press(about('Station'));
      await new Promise<void>((done) => { go = done; });
      await press(about('School'));
    });
    await vi.waitFor(() => expect(go).toBeDefined());
    const second = agent.play((press) => press(about('Market')));
    go!();
    expect(await Promise.all([first, second])).toEqual([false, true]);
    expect(await steps(page)).toEqual(['agent Station', 'agent Market']);
  });

  it('leaves the errors of a script to whoever called it', async () => {
    await expect(agent.play(async () => { throw new Error('a fault in the script'); })).rejects.toThrow('a fault in the script');
  });
});
