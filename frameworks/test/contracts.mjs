// Runs as one browser function in a fresh document per SDK. Exercise actual
// callbacks and DOM state without manufacturing assistant or provider replies.
export async function exercise(framework) {
  const { bindTools, runTool } = await import('./cdc-sdk/index.mjs');
  const mark = document.getElementById('m1');
  const actionSchema = { type: 'object', required: ['snapshot', 'mark'], additionalProperties: false,
    properties: { snapshot: { type: 'string' }, mark: { type: 'string' } } };
  const tools = [
    { name: 'chart_context', description: 'Read the chart',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
    { name: 'viz.point_at_mark', description: 'Point at a mark', inputSchema: actionSchema },
    { name: 'propose_selection', description: 'Ask for approval', inputSchema: actionSchema },
  ];
  let checks = 0;
  function check(ok, label) {
    if (!ok) throw new Error(framework + ' failed ' + label);
    checks++;
  }
  async function refuses(result, label, accepts = () => true) {
    try { await result; } catch (error) { check(accepts(error), label); return; }
    throw new Error(framework + ' accepted ' + label);
  }
  const events = [];
  const host = async (name, args) => {
    events.push(name);
    if (name === 'chart_context') return { snapshot: mark.dataset.revision, mark: mark.id };
    if (args.snapshot !== mark.dataset.revision || args.mark !== mark.id)
      return { ok: false, reason: 'refresh_context' };
    if (name !== 'viz.point_at_mark') throw new Error('Unexpected mutation');
    mark.dataset.highlighted = 'true';
    return { ok: true, display: 'shown' };
  };

  const args = await runTool(framework, tools, host, 'chart_context', {});
  check(args.snapshot === 'r1' && args.mark === 'm1', 'read');
  const menu = await bindTools(framework, tools, host);
  const point = menu.alias('viz.point_at_mark');
  check(point === 'viz_point_at_mark' && menu.tools.length === 3, 'tool menu');
  const definition = menu.tools[1].function ?? menu.tools[1].toolSpec ?? menu.tools[1];
  check(definition.name === point, 'SDK tool name');
  const schema = definition.parameters ?? definition.inputSchema ?? definition.schema;
  check(schema.required.includes('snapshot') && schema.additionalProperties === false, 'schema');
  const result = await menu.invoke(point, framework === 'mistral' ? JSON.stringify(args) : args);
  check(result.ok && result.display === 'shown' && mark.dataset.highlighted === 'true', 'point');
  check(!mark.hasAttribute('aria-selected'), 'point never selects');
  check(events.join() === 'chart_context,viz.point_at_mark', 'exact native names');
  mark.dataset.revision = 'r2';
  check((await menu.invoke(point, args)).reason === 'refresh_context', 'stale snapshot');
  for (const malformed of [null, [], {}, { ...args, mark: 2 }, { ...args, approve: true },
    { ...args, mark: undefined }, { ...args, mark: NaN },
    { type: 'tool_call', name: point, id: 'nested', args }]) {
    await refuses(menu.invoke(point, malformed), 'bad arguments');
  }
  await refuses(menu.invoke('other', args), 'unknown name');
  await refuses(bindTools(framework, [...tools, { ...tools[1], name: point }], host), 'alias collision');
  await refuses(runTool('unsupported', tools, host, 'chart_context', {}), 'unknown SDK');
  check(events.length === 3, 'no malformed dispatch');

  const supplied = { ...args };
  const detached = runTool(framework, tools, (_, input) => input, 'viz.point_at_mark', supplied);
  supplied.mark = 'changed';
  check((await detached).mark === 'm1', 'detached input');
  const failure = new Error('Viewer closed');
  await refuses(runTool(framework, tools, async () => { throw failure; }, 'chart_context', {}),
    'host failure', error => error.message === failure.message);

  const controller = new AbortController();
  const gate = Promise.withResolvers();
  const entered = Promise.withResolvers();
  const binding = await bindTools(framework, tools, async () => {
    events.push('proposal');
    entered.resolve();
    await gate.promise;
    if (!controller.signal.aborted) mark.setAttribute('aria-selected', 'true');
    return { ok: !controller.signal.aborted };
  }, { signal: controller.signal });
  const pending = binding.invoke('propose_selection', { ...args, snapshot: 'r2' });
  await entered.promise;
  controller.abort(failure);
  await refuses(pending, 'abort during approval', e => e === failure);
  gate.resolve();
  await refuses(binding.invoke('chart_context', {}), 'abort before entry', e => e === failure);
  check(events.length === 4 && !mark.hasAttribute('aria-selected'), 'no late mutation');
  return checks;
}
