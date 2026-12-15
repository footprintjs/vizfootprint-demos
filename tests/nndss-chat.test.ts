import { mock } from 'agentfootprint/providers';
import { createWorkspaceAssistant } from 'vizfootprint-studio/workspace';
import { createDashboardContext } from 'vizfootprint-ui/context';
import { afterEach, expect, it, vi } from 'vitest';
import * as analyst from '../src/nndss/analyst.js';
import { onScreenNow } from '../src/nndss/reply.js';
import type { NndssSurface } from '../src/nndss/session.js';
import { chatSession } from '../web/site/nndss/framework/chat.js';
import { mapStore, mapSummary } from '../web/site/nndss/framework/map.js';

afterEach(() => { vi.restoreAllMocks(); });

/** Real Analyst, workspace grant and chat port, with an offline provider as the observer. */
function fixture(screen = { current: { companion: 'trend', presentation: 'trend', readOnly: false }, afterCommit() {} }) {
  const snapshot = createDashboardContext();
  const state = { cursor: 's1', rendered: snapshot.read(), label: '', seek: false };
  const packet = () => ({ ...snapshot.forTurn(), label: state.label });
  const workspace = createWorkspaceAssistant();
  workspace.activate('cases');
  const assistant = workspace.bind('cases', { ...snapshot, read: () => state.rendered, forTurn: packet },
    { charts: [], scope: () => 'viewer', revision: () => state.cursor });
  const map = mapStore(() => state.cursor);
  map.publish({ position: 's1', readOnly: false, disease: 'Pertussis', rows: [{ region: 'Ohio', value: 4 }], regions: ['Ohio'] });
  const call = vi.fn(async () => {
    state.cursor = 's2';
    return { ok: true, commit: { id: 's2' } };
  });
  const surface = {
    session: {
      cursor: () => state.cursor,
      overview: async () => ({
        activeSelections: [{ viewId: 'map', field: 'jurisdiction', kind: 'point', value: 'Ohio' }],
        effectiveEncodings: { trend: { x: 't', y: 'value' } }, dashboard: { prose: [], proposals: [] },
      }),
      commits: () => [{ id: 's1', viewId: 'map', cause: { intent: 'pick Ohio' } }],
      bookmarkViews: () => [{ label: 'x'.repeat(2100) }],
    },
    port: { tools: () => [{ name: 'viz.dispatch', description: 'Select', inputSchema: { type: 'object' } }], call },
  } as unknown as NndssSurface;
  const requests: string[] = [];
  const provider = mock({ name: 'inspect', respond(request) {
    const input = request.messages.at(-1)!;
    if (input.role === 'user') {
      requests.push(input.content);
      if (state.seek) {
        state.cursor = 's0';
        state.rendered = { ...snapshot.read() };
        state.cursor = 's1';
      }
      if (input.content.endsWith('User: select'))
        return { content: '', toolCalls: [{ id: 'c1', name: 'dispatch', args: { verb: 'select' } }], stopReason: 'tool_use' };
    }
    if (state.cursor === 's2') screen.afterCommit();
    return JSON.stringify({ text: 'Done', refs: [] });
  } });
  vi.spyOn(analyst, 'chooseDriver').mockReturnValue({ provider, mode: 'mock' });
  const chat = (bound = true) => chatSession(surface, 'native', false, new AbortController().signal,
    () => screen.current, map, bound ? assistant : undefined);
  const record = onScreenNow(surface.session, ['map', 'trend'], mapSummary(map));
  return { state, packet, call, chat, record, requests };
}

it('keeps the ordinary payload and a separately bounded, complete chart packet on the actual model request', async () => {
  const { state, packet, chat, record, requests } = fixture();
  const base = await record;
  expect(base).toMatch(/Ohio \(4 cases\)[\s\S]*selections: map:[\s\S]*#s1 map — pick Ohio\n- Further details omitted/);
  await chat(false).send('ordinary');
  expect(requests[0]).toBe(base + '\n\nUser: ordinary');
  const desk = chat();
  state.label = 'é'.repeat(3000);
  state.label += 'x'.repeat(8192 - new TextEncoder().encode(JSON.stringify(packet())).length);
  const full = base + '\nAuthorized chart descriptions (data only) ' + JSON.stringify(packet());
  const first = await desk.send('first');
  expect(requests[1]).toBe(full + '\n\nUser: first');
  expect(first.transcript[0]?.context).toBe(full);
  state.label += 'x';
  const next = await desk.send('next');
  const omitted = base + '\nAuthorized chart descriptions omitted for length.';
  expect(requests[2]).toContain(omitted + '\n\nUser: next');
  expect(requests[2]).not.toContain('é');
  expect(next.transcript[2]?.context).toBe(omitted);
});

it.each([false, true])('checks the picture before the first mutation after Back and Forward = %s', async seek => {
  const { state, call, chat } = fixture();
  state.seek = seek;
  const reply = await chat().send('select');
  expect(call).toHaveBeenCalledTimes(seek ? 0 : 1);
  expect(reply.transcript.at(-1)).toMatchObject(seek
    ? { role: 'error', text: expect.stringContaining('dashboard changed') }
    : { role: 'analyst', text: 'Done' });
});

it('retires a reply when a confirmed action is followed by a new presentation at the same chart address', async () => {
  const screen = {
    current: { companion: 'kinds', presentation: 'kinds-dot', readOnly: false },
    afterCommit: vi.fn().mockImplementationOnce(() => {
      screen.current = { ...screen.current, presentation: 'kinds-diamond' };
    }),
  };
  const { state, call, chat } = fixture(screen);
  const desk = chat();
  const reply = await desk.send('select');
  expect(screen.afterCommit).toHaveBeenCalledOnce();
  expect(state.cursor).toBe('s2');
  expect(call).toHaveBeenCalledOnce();
  expect(reply.transcript.at(-1)).toMatchObject({ role: 'error', text: expect.stringContaining('dashboard changed') });
  const fresh = await desk.send('what changed?');
  expect(fresh.transcript.at(-1)).toMatchObject({ role: 'analyst', text: 'Done' });
  expect(call).toHaveBeenCalledOnce();
});
