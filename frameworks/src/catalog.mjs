import { Validator } from '@cfworker/json-schema';

// Capture the exact data crossing an asynchronous SDK boundary. Undefined,
// non-finite numbers and class instances cannot be represented losslessly.
export function copyJson(data) {
  return JSON.parse(JSON.stringify(data, function (key, value) {
    if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
      Number.isFinite(value) || Array.isArray(value)) return value;
    if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) return value;
    throw new TypeError('Expected plain JSON data');
  }));
}

/** Keep the native name private to the host. Only the aliases reach SDKs. */
export function catalog(tools, call, signal) {
  if (!Array.isArray(tools) || typeof call !== 'function') throw new TypeError('Missing menu or host');
  const entries = new Map();
  const aliases = new Map();
  for (const { name, description, inputSchema } of copyJson(tools)) {
    if (typeof name !== 'string' || !/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(name) ||
      typeof description !== 'string' || !description.trim() || inputSchema?.type !== 'object') {
      throw new TypeError('Expected a named tool with a description and object schema');
    }
    const alias = name.replace(/[.-]/g, '_');
    if (entries.has(alias)) throw new TypeError('Ambiguous tool name');
    const validator = new Validator(inputSchema);
    function checked(raw) {
      const args = copyJson(raw);
      // An SDK may otherwise unwrap a nested tool call before checking its schema.
      if (args?.type === 'tool_call' || !validator.validate(args).valid) {
        throw new TypeError('Invalid arguments for ' + alias);
      }
      return args;
    }
    entries.set(alias, {
      name: alias, description, inputSchema, checked,
      async execute(raw) {
        const input = checked(raw);
        signal?.throwIfAborted();
        const result = await call(name, input);
        signal?.throwIfAborted();
        return result;
      },
    });
    aliases.set(name, alias);
  }
  return { entries, aliases };
}
