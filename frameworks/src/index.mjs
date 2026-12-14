import { catalog, copyJson } from './catalog.mjs';

const adapters = new Map([
  ['strands', () => import('./strands.mjs')],
  ['langchain', () => import('./langchain.mjs')],
  ['langgraph', () => import('./langgraph.mjs')],
  ['mistral', () => import('./mistral.mjs')],
]);

// Stop waiting for a held host action. The host must check the same signal
// when admitting a mutation, as well as the current viewer and chart revision.
async function whileActive(signal, operation) {
  if (!signal) return operation();
  signal.throwIfAborted();
  let stop;
  const cancelled = new Promise((_, reject) => {
    stop = () => reject(signal.reason);
    signal.addEventListener('abort', stop, { once: true });
  });
  try {
    const value = await Promise.race([operation(), cancelled]);
    signal.throwIfAborted();
    return value;
  } finally {
    signal.removeEventListener('abort', stop);
  }
}

/** Bind once per chart session. Call invoke with a name from the SDK menu. */
export async function bindTools(framework, tools, call, { signal } = {}) {
  signal?.throwIfAborted();
  const load = adapters.get(framework);
  if (!load) throw new TypeError('Unknown framework');
  const { entries, aliases } = catalog(tools, call, signal);
  const { bind } = await whileActive(signal, load);
  const bound = bind(entries);
  function alias(name) {
    if (!aliases.has(name)) throw new TypeError('Unknown Viz tool');
    return aliases.get(name);
  }
  async function invoke(name, raw) {
    signal?.throwIfAborted();
    if (!entries.has(name)) throw new TypeError('Unknown SDK tool');
    const value = framework === 'mistral' && typeof raw === 'string' ? JSON.parse(raw) : raw;
    const args = entries.get(name).checked(value);
    return whileActive(signal, () => bound.invoke(name, args));
  }
  return { tools: bound.tools, alias, invoke };
}

/** Use the original Viz tool name for a single dispatch. */
export async function runTool(framework, tools, call, name, args, options) {
  options?.signal?.throwIfAborted();
  const input = copyJson(args);
  const binding = await bindTools(framework, tools, call, options);
  return binding.invoke(binding.alias(name), input);
}
