import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startAnalyst } from './server.mjs';
import { MAX_BYTES, MODEL } from './messages.mjs';

const page = '<html><head><script type="module" src="/assets/index.js"></script></head></html>';
let site;
before(async () => {
  site = await mkdtemp(join(tmpdir(), 'local-analyst-'));
  for (const name of ['nndss', 'education/explore', 'assets', 'data/nndss/graph', 'frameworks/chunks']) {
    await mkdir(join(site, name), { recursive: true });
  }
  await Promise.all(Object.entries({
    'index.html': page, 'nndss/index.html': page, 'education/explore/index.html': page, 'assets/index.js': 'export {}',
    'assets/theme.css': 'body {}', 'data/nndss/graph/views.json': '[]',
    'data/nndss/snapshot.csv': 'week,cases', 'frameworks/chunks/tool.mjs': 'export default 42',
  }).map(([file, body]) => writeFile(join(site, file), body)));
});
after(async () => { if (site) await rm(site, { recursive: true }); });

const turn = { messages: [{ role: 'user', content: 'What changed?' }] };
const usage = { input_tokens: 150, output_tokens: 40, cache_read_input_tokens: 50 };
const reply = {
  id: 'msg_fixture', model: MODEL, type: 'message', role: 'assistant', usage,
  content: [{ type: 'tool_use', id: 'call1', name: 'chart_context', input: {} }],
  stop_reason: 'tool_use', stop_sequence: null,
};

async function fixture(t, transport = async () => Response.json(reply), timeoutMs) {
  const calls = [];
  const { close, origin, url, explorerUrl } = await startAnalyst({
    site, timeoutMs,
    provider: (body, signal) => {
      calls.push(body);
      return transport(body, signal);
    },
  });
  t.after(close);
  const endpoint = origin + '/api/analyst/messages';
  const headers = { origin, 'x-cdc-analyst': '1', 'content-type': 'application/json' };
  const send = (target) => (input, replace = {}, signal) => fetch(target, {
    method: 'POST', headers: { ...headers, ...replace }, signal,
    body: typeof input === 'string' ? input : JSON.stringify(input),
  });
  return { calls, origin, url, explorerUrl, endpoint, headers, post: send(endpoint), classify: send(origin + '/api/chart-intent') };
}

test('local chart intent on both dashboards, analyst chat only on CDC, static files intact', async (t) => {
  const { calls, origin, url, explorerUrl } = await fixture(t);
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/nndss\/$/);
  const entry = await fetch(url + '?framework=strands');
  assert.equal(entry.headers.get('x-frame-options'), 'DENY');
  assert.match(entry.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const cdc = await entry.text();
  const chartIntent = /<meta name="chart-intent-model" content="claude-haiku-4-5">/;
  assert.match(cdc, /<meta name="cdc-local-model" content="claude-haiku-4-5">/);
  assert.match(cdc, chartIntent);
  assert.equal(explorerUrl, origin + '/education/explore/');
  const explorer = await (await fetch(explorerUrl)).text();
  assert.match(explorer, chartIntent);
  assert.doesNotMatch(explorer, /cdc-local-model/);
  assert.equal(await readFile(join(site, 'education/explore/index.html'), 'utf8'), page);
  assert.equal(await (await fetch(origin)).text(), page);
  assert.equal(await readFile(join(site, 'nndss/index.html'), 'utf8'), page);
  for (const [file, mime] of [
    ['assets/index.js', 'text/javascript'], ['frameworks/chunks/tool.mjs', 'text/javascript'],
    ['assets/theme.css', 'text/css'], ['data/nndss/graph/views.json', 'application/json'],
    ['data/nndss/snapshot.csv', 'text/csv'],
  ]) {
    const asset = await fetch(origin + '/' + file);
    assert.equal(asset.status, 200);
    assert.equal(asset.headers.get('content-type').split(';')[0], mime);
    assert.equal(await asset.text(), await readFile(join(site, file), 'utf8'));
  }
  assert.equal((await fetch(origin + '/assets/missing.mjs')).status, 404);
  assert.equal(calls.length, 0);
});

test('same-origin tool cycle preserves cache markers, results and usage with fixed model and token cap', async (t) => {
  const { calls, post } = await fixture(t);
  const body = {
    ...turn, model: 'browser-choice', max_tokens: 8000,
    system: [{ type: 'text', text: 'Read what is visible', cache_control: { type: 'ephemeral' } }],
    tools: [{ name: 'chart_context', description: 'Read chart', input_schema: { type: 'object' } }],
    tool_choice: { type: 'auto', disable_parallel_tool_use: true }, temperature: 0,
  };
  const result = await post(body, { 'sec-fetch-site': 'same-origin' });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('access-control-allow-origin'), null);
  assert.deepEqual(await result.json(), reply);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0])), {
    ...body, model: 'claude-haiku-4-5', max_tokens: 2048, stream: false,
  });
  const messages = [
    ...body.messages, { role: 'assistant', content: reply.content },
    { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'call1', content: '{"count":11}' }] },
  ];
  assert.equal((await post({ ...body, messages })).status, 200);
  assert.deepEqual(calls[1].messages, messages);
});

test('requires the page origin, exact local host, dashboard header and JSON before any provider call', async (t) => {
  const { calls, endpoint, post } = await fixture(t);
  for (const headers of [
    { origin: '' }, { origin: 'https://example.invalid' }, { 'x-cdc-analyst': '' },
    { 'content-type': 'text/plain' }, { 'sec-fetch-site': 'cross-site' },
  ]) assert.equal((await post(turn, headers)).status, 403);
  const status = await new Promise((resolve, reject) => {
    request(endpoint, { headers: { host: 'localhost' } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }).on('error', reject).end();
  });
  assert.equal(status, 403);
  assert.equal((await fetch(endpoint)).status, 405);
  const preflight = await fetch(endpoint, { method: 'OPTIONS' });
  assert.equal(preflight.status, 405);
  assert.equal(preflight.headers.get('access-control-allow-origin'), null);
  assert.equal(calls.length, 0);
});

test('malformed, streaming, unsupported or oversized inputs never reach the provider', async (t) => {
  const { calls, post } = await fixture(t);
  for (const bad of [
    '{', null, { messages: [] }, { ...turn, stream: true }, { ...turn, tools: [{ type: 'web_search' }] },
    { messages: [{ role: 'system', content: 'unsupported role' }] },
    { messages: [{ role: 'user', content: [{ type: 'image' }] }] },
  ]) assert.equal((await post(bad)).status, 400);
  assert.equal((await post({ ...turn, system: 'é'.repeat(MAX_BYTES / 2) })).status, 413);
  assert.equal(calls.length, 0);
});

test('provider errors and oversized or malformed responses remain private', async (t) => {
  const answers = [
    () => new Response('provider diagnostic', { status: 401 }),
    () => Response.json({ detail: 'provider diagnostic' }),
    () => Response.json({ ...reply, content: [{ type: 'text', text: 'a'.repeat(MAX_BYTES) }] }),
    () => { throw new Error('provider diagnostic'); },
  ];
  const { post } = await fixture(t, () => answers.shift()());
  while (answers.length) {
    const response = await post(turn);
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'Model request failed' });
  }
});

test('time limit cancels a pending provider', async (t) => {
  const { post } = await fixture(t, (_, signal) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  }), 35);
  assert.equal((await post(turn)).status, 504);
});

test('a disconnected browser releases its pending model request', { timeout: 5_000 }, async (t) => {
  const ready = Promise.withResolvers();
  const stopped = Promise.withResolvers();
  const { post } = await fixture(t, (_, signal) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => { stopped.resolve(); reject(signal.reason); }, { once: true });
    ready.resolve();
  }));
  const controller = new AbortController();
  const pending = post(turn, {}, controller.signal);
  await ready.promise;
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  await stopped.promise;
});

const cdc = {
  title: 'Pertussis · 51 reporting areas', measure: 'Reported cases', categoryLabel: 'Reporting areas',
  question: 'Which areas reported the most cases?',
};
const uae = {
  title: 'UAE graduates · 2020–2024', measure: 'Graduates', categoryLabel: 'Fields of study',
  question: 'Make that a trend instead.', previous: 'distribution',
};
const chartCall = (intent) => ({ type: 'tool_use', id: 'call1', name: 'chart_intent', input: { intent } });

test('one constrained Haiku tool request per question, including follow-up and refusal', async (t) => {
  const answers = ['compare', 'trend', 'distribution', 'unsupported'];
  let next = 0;
  const model = 'claude-haiku-4-5-20251001';
  const { classify, calls } = await fixture(t, () => Response.json({
    ...reply, model, content: [chartCall(answers[next++])],
  }));
  const questions = [cdc, uae, { ...cdc, question: 'Show a histogram.' }, { ...uae, question: 'Forecast sales.' }];
  for (const [i, question] of questions.entries()) {
    const response = await classify(question);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      intent: answers[i], id: reply.id, model, usage: { input_tokens: 150, output_tokens: 40 },
    });
    const call = calls[i];
    assert.equal(call.model, MODEL);
    assert.equal(call.stream, false);
    assert.equal(call.max_tokens, 160);
    assert.deepEqual(call.messages, [{ role: 'user', content: JSON.stringify(question) }]);
    assert.deepEqual(call.tool_choice, { type: 'tool', name: 'chart_intent', disable_parallel_tool_use: true });
    assert.equal(call.tools.length, 1);
    assert.equal(call.tools[0].name, 'chart_intent');
    assert.deepEqual(call.tools[0].input_schema, {
      type: 'object', required: ['intent'], additionalProperties: false,
      properties: { intent: { type: 'string', enum: answers } },
    });
  }
  assert.equal(calls.length, 4);
});

test('chart intent rejects browser credentials, raw data and malformed labels before dispatch', async (t) => {
  const { classify, calls } = await fixture(t);
  for (const headers of [
    { origin: '' }, { 'x-cdc-analyst': '' }, { 'x-api-key': 'test' }, { authorization: 'test' },
    { 'sec-fetch-site': 'cross-site' }, { 'content-type': 'text/plain' },
  ]) assert.equal((await classify(cdc, headers)).status, 403);
  for (const invalid of [
    null, [], {}, { ...cdc, question: ' ' }, { ...uae, question: 'x'.repeat(1001) },
    { ...cdc, rows: [] }, { ...uae, model: 'other' }, { ...cdc, previous: 'unsupported' },
    { ...cdc, title: 'x'.repeat(241) }, { ...cdc, measure: ['count'] }, { ...cdc, categoryLabel: '' },
  ]) assert.equal((await classify(invalid)).status, 400);
  assert.equal(calls.length, 0);
});

test('chart intent fails closed on invalid, mixed or incomplete provider decisions', async (t) => {
  const valid = chartCall('trend');
  const answers = [
    { content: [chartCall('other')] }, { content: [{ ...valid, name: 'different' }] },
    { content: [{ ...valid, input: { intent: 'compare', extra: 'diagnostic' } }] },
    { content: [valid, valid] }, { content: [{ type: 'text', text: 'diagnostic' }] },
    { content: [valid], stop_reason: 'max_tokens' }, { content: [valid], model: 'other' },
    { content: [valid], usage: { ...usage, input_tokens: -1 } },
    { content: [valid], usage: { ...usage, output_tokens: -1 } },
    { content: [valid], usage: { ...usage, output_tokens: 1.5 } },
    { content: [valid], usage: { ...usage, input_tokens: Number.MAX_SAFE_INTEGER + 1 } },
    { content: [valid], usage: { ...usage, input_tokens: null } },
  ];
  const { classify } = await fixture(t, () => Response.json({ ...reply, ...answers.shift() }));
  while (answers.length) {
    const response = await classify(uae);
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'Model request failed' });
  }
});

test('chat and chart questions share the same two-request limit', { timeout: 5000 }, async (t) => {
  const ready = Promise.withResolvers();
  const release = Promise.withResolvers();
  let count = 0;
  const { post, classify, calls } = await fixture(t, async () => {
    if (++count === 2) ready.resolve();
    await release.promise;
    return Response.json({ ...reply, content: [chartCall('compare')] });
  });
  const pending = Promise.all([post(turn), classify(cdc)]);
  try {
    await ready.promise;
    assert.equal((await classify(uae)).status, 429);
    assert.equal(calls.length, 2);
  } finally {
    release.resolve();
  }
  assert.deepEqual((await pending).map((result) => result.status), [200, 200]);
  assert.equal((await classify(uae)).status, 200);
});
