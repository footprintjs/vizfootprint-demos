import { describe, it, expect, vi } from 'vitest';
import { checkedPort } from '../web/site/nndss/framework/approval.js';

function fixture(allow: boolean) {
  let cursor = 'a';
  const controller = new AbortController();
  const approve = vi.fn(() => allow);
  const call = vi.fn(async (name: string) => {
    if (name === 'viz.whats_here' || name === 'viz.paths') return {ok: true, cursor};
    cursor = 'b';
    if (name === 'viz.propose_chart') return {ok: true, commitId: 'b'};
    if (name === 'viz.declare_analysis') return {ok: true, analysis: {commit: {id: 'b'}}};
    return {ok: true, commit: {id: 'b'}};
  });
  const checked = checkedPort({tools: () => [], call}, () => cursor, controller.signal, approve);
  return {checked, call, approve, cursor: () => cursor, advance: () => { cursor = 'other'; }, controller};
}

describe('local Analyst approval and cursor custody', () => {
  it.each(['archive','restore','adopt','discard','switch','unknown'])('declines path %s without calling the dashboard', async action => {
    const { checked, call, cursor } = fixture(true);
    expect(await checked.port.call('viz.paths', {action})).toMatchObject({ok:false, reason:'DECLINED'});
    expect(call).not.toHaveBeenCalled();
    expect(cursor()).toBe('a');
    expect(await checked.port.call('viz.paths', {action:'list'})).toMatchObject({ok:true,cursor:'a'});
  });
  it.each(['viz.dispatch','viz.propose_chart','viz.declare_analysis'])('recognizes the committed result from %s before the next read', async name => {
    const {checked, approve} = fixture(true);
    await checked.port.call(name, {verb:'select'});
    expect(approve).toHaveBeenCalledOnce();
    expect(await checked.port.call('viz.whats_here')).toMatchObject({ok:true,cursor:'b'});
  });
  it('blocks refused, oversized and stale changes and discards a stopped session', async () => {
    const {checked, approve, call, controller, advance} = fixture(false);
    expect(await checked.port.call('viz.bookmark', {label:'x'})).toMatchObject({ok:false});
    expect(await checked.port.call('viz.bookmark', {label:'x'.repeat(900)})).toMatchObject({ok:false});
    expect(approve).toHaveBeenCalledOnce();
    advance();
    await expect(checked.port.call('viz.dispatch', {verb:'select'})).rejects.toThrow(/dashboard changed/);
    checked.begin();
    controller.abort();
    await expect(checked.port.call('viz.whats_here')).rejects.toThrow(/dashboard changed/);
    expect(call).not.toHaveBeenCalled();
  });
});

it('refuses entry during a same-cursor presentation, including after a prompt', async () => {
  let showing = false;
  const call = vi.fn(async () => ({ok:true}));
  const checked = checkedPort({tools: () => [], call}, () => 'same', new AbortController().signal,
    () => { showing = true; return true; }, () => !showing);
  checked.begin();
  await expect(checked.port.call('viz.dispatch', {verb:'select'})).rejects.toThrow(/dashboard changed/);
  expect(() => checked.begin()).toThrow(/dashboard changed/);
  expect(call).not.toHaveBeenCalled();
});

it('rechecks the rendered picture after approval, even when the user returned to the same cursor', async () => {
  let fresh = true;
  const call = vi.fn(async () => ({ ok: true }));
  const checked = checkedPort({ tools: () => [], call }, () => 's1', new AbortController().signal,
    () => { fresh = false; return true; });
  checked.begin(() => fresh);
  await expect(checked.port.call('viz.dispatch', { verb: 'select' })).rejects.toThrow(/dashboard changed/);
  expect(call).not.toHaveBeenCalled();
});

it('retains the picture check after a read, a bookmark, a refusal and an unchanged cursor', async () => {
  let fresh = true;
  const call = vi.fn(async (name: string) => {
    if (name === 'viz.bookmark') return { ok: true, bookmark: { id: 'b1' } };
    return { ok: name !== 'viz.declare_analysis', commit: { id: 's1' } };
  });
  const checked = checkedPort({ tools: () => [], call }, () => 's1', new AbortController().signal, () => true);
  checked.begin(() => fresh);
  for (const name of ['viz.whats_here', 'viz.bookmark', 'viz.declare_analysis', 'viz.dispatch'])
    await checked.port.call(name, { verb: 'select' });
  fresh = false;
  await expect(checked.port.call('viz.dispatch', { verb: 'select' })).rejects.toThrow(/dashboard changed/);
  expect(call).toHaveBeenCalledTimes(4);
});

it('does not dispatch the same map selection twice after a confirmed result on this turn', async () => {
  const {checked, call, approve} = fixture(true);
  const pick = {verb:'select', viewId:'map', field:'jurisdiction', value:'Ohio'};
  checked.begin();
  await checked.port.call('viz.dispatch', pick);
  await checked.port.call('viz.whats_here');
  const repeat = () => checked.port.call('viz.dispatch', {...pick, intent:'Reconfirm', asOf:'b'});
  expect(await repeat()).toMatchObject({ok:false, reason:'ALREADY_SELECTED'});
  expect(approve).toHaveBeenCalledOnce();
  expect(call).toHaveBeenCalledTimes(2);
  checked.begin();
  expect(await repeat()).toMatchObject({ok:true});
  expect(approve).toHaveBeenCalledTimes(2);
});

it('permits a distinct pick and forgets a prior pick after another commit', async () => {
  let id = 0;
  const current = () => 's' + id;
  const call = vi.fn(async () => ({ok:true, commit:{id:'s' + (++id)}}));
  const {port} = checkedPort({tools: () => [], call}, current, new AbortController().signal, () => true);
  for (const value of ['Ohio','Florida','Ohio']) {
    expect(await port.call('viz.dispatch', {verb:'select', viewId:'map', field:'jurisdiction', value})).toMatchObject({ok:true});
  }
  expect(id).toBe(3);
});
