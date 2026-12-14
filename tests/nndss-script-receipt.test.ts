import { describe, expect, it } from 'vitest';
import { createNndssAnalyst, scriptedNndssMock } from '../src/nndss/analyst.js';
import { buildNndssSurface } from '../src/nndss/surface.js';

describe('scripted CDC Analyst receipts', () => {
  it('stops at a refused analysis, retries on a new turn and reports a duplicate bookmark', async () => {
    const { port, session } = buildNndssSurface();
    let refuse = true;
    const calls: string[] = [];
    const analyst = createNndssAnalyst({
      tools: () => port.tools(),
      async call(name, args, context) {
        calls.push(name);
        if (refuse && name === 'viz.declare_analysis') {
          return { ok: false, verb: 'analyze', gap: { reason: 'unavailable' } };
        }
        return port.call(name, args, context);
      },
    }, { keepRecording: false });

    const first = await analyst.send('Compare areas');
    expect(calls.splice(0)).toEqual(['viz.whats_here', 'viz.dispatch', 'viz.declare_analysis']);
    expect(JSON.parse(first.text)).toEqual({ text: 'I could not confirm the casesByArea analysis. I stopped there.', refs: [] });
    expect(session.bookmarkViews()).toHaveLength(0);

    refuse = false;
    const retry = JSON.parse((await analyst.send('Try again')).text);
    expect(calls.splice(0)).toEqual(['viz.whats_here', 'viz.dispatch', 'viz.declare_analysis', 'viz.bookmark']);
    expect(retry.text).toContain('ran casesByArea');
    expect(retry.refs).toHaveLength(3);
    const duplicate = await analyst.send('Once more');
    expect(JSON.parse(duplicate.text)).toEqual({ text: 'I could not confirm the bookmark. I stopped there.', refs: [] });
    expect(session.bookmarkViews().map((b) => b.label)).toEqual(['Pertussis by area']);
  });

  it.each([
    ['unreadable selection', 'not JSON'],
    ['missing commit', '{"ok":true,"verb":"select"}'],
    ['refusal with an id', '{"ok":false,"verb":"select","commit":{"id":"s1"}}'],
    ['wrong landing', '{"ok":true,"verb":"select","bookmark":{"id":"b1"}}'],
  ])('stops on %s', async (_, content) => {
    const reply = await scriptedNndssMock().complete({
      model: 'scripted',
      messages: [
        { role: 'user', content: 'Compare areas' },
        { role: 'tool', toolName: 'whats_here', toolCallId: 'c0', content: '{"ok":true}' },
        { role: 'tool', toolName: 'dispatch', toolCallId: 'c1', content },
      ],
    });
    expect(reply.toolCalls ?? []).toEqual([]);
    expect(JSON.parse(reply.content)).toEqual({ text: 'I could not confirm the Pertussis selection. I stopped there.', refs: [] });
  });
});
