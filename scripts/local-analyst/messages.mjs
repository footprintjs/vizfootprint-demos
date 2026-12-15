// Non-streaming subset of AgentFootprint's browserAnthropic Messages wire.
// The browser executes dashboard tools. Only ordinary client tools are admitted.
export const MODEL = 'claude-haiku-4-5';
export const MAX_BYTES = 512 * 1024;
const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string';
const named = (v) => isText(v) && /^[a-zA-Z0-9_-]{1,64}$/.test(v);
const list = (v, max, check) => Array.isArray(v) && v.length <= max && v.every(check);
const optional = (v, check) => v === undefined || check(v);
const fields = (v, allowed) => isRecord(v) && Object.keys(v).every((key) => allowed.includes(key));
const cache = (v) => fields(v, ['type', 'ttl']) && v.type === 'ephemeral' && [undefined, '5m', '1h'].includes(v.ttl);

function textBlock(v) {
  return fields(v, ['type', 'text', 'cache_control', 'citations']) && v.type === 'text'
    && isText(v.text) && optional(v.cache_control, cache)
    && (v.citations == null || (Array.isArray(v.citations) && !v.citations.length));
}

function message({ role, content } = {}) {
  if (role !== 'user' && role !== 'assistant') return false;
  if (isText(content)) return content.length > 0;
  return list(content, 128, (block) => {
    if (textBlock(block)) return true;
    if (!isRecord(block) || !optional(block.cache_control, cache)) return false;
    if (role === 'user') {
      return fields(block, ['type', 'tool_use_id', 'content', 'is_error', 'cache_control'])
        && block.type === 'tool_result' && isText(block.tool_use_id) && isText(block.content)
        && optional(block.is_error, (b) => typeof b === 'boolean');
    }
    return fields(block, ['type', 'name', 'id', 'input', 'caller', 'toolset_name', 'cache_control'])
      && block.type === 'tool_use' && isText(block.id) && named(block.name) && isRecord(block.input)
      && block.toolset_name == null && optional(block.caller, (c) => fields(c, ['type']) && c.type === 'direct');
  }) && content.length > 0;
}

function tool(v) {
  return fields(v, ['name', 'description', 'input_schema', 'cache_control']) && named(v.name)
    && isText(v.description) && isRecord(v.input_schema) && optional(v.cache_control, cache);
}

function choice(v) {
  return fields(v, ['type', 'name', 'disable_parallel_tool_use'])
    && (v.type === 'auto' || (v.type === 'tool' && named(v.name)))
    && optional(v.disable_parallel_tool_use, (b) => typeof b === 'boolean');
}

export function requestBody(input) {
  const allowed = ['model', 'max_tokens', 'messages', 'system', 'tools', 'tool_choice',
    'temperature', 'stop_sequences', 'stream', 'output_config'];
  if (!fields(input, allowed) || !optional(input.stream, (v) => v === false)) return null;
  const { messages, system, tools, tool_choice, temperature, stop_sequences, output_config } = input;
  if (!list(messages, 128, (v) => fields(v, ['role', 'content']) && message(v)) || !messages.length
    || !optional(system, (v) => isText(v) || list(v, 64, textBlock))
    || !optional(tools, (v) => list(v, 64, tool))
    || !optional(tool_choice, choice)
    || !optional(temperature, (n) => Number.isFinite(n) && n >= 0 && n <= 1)
    || !optional(stop_sequences, (v) => list(v, 32, isText))
    || !optional(output_config, (v) => fields(v, ['format']) && fields(v.format, ['type', 'schema'])
      && v.format.type === 'json_schema' && isRecord(v.format.schema))) return null;
  return { model: MODEL, max_tokens: 2048, stream: false, messages, system, tools, tool_choice,
    temperature, stop_sequences, output_config };
}

// A byte limit applies even when Content-Length is absent or the response is compressed.
export async function readJSON(stream) {
  const chunks = [];
  let total = 0;
  for await (const chunk of stream) {
    total += chunk.byteLength;
    if (total > MAX_BYTES) throw new RangeError('Too large');
    chunks.push(chunk);
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
}

export async function responseBody(response) {
  const data = await readJSON(response.body);
  if (!isRecord(data) || data.role !== 'assistant' || !isText(data.id) || !isText(data.model)
    || !Array.isArray(data.content) || !message(data) || !isText(data.stop_reason)
    || !Number.isSafeInteger(data.usage?.input_tokens) || !Number.isSafeInteger(data.usage?.output_tokens)) {
    throw new Error('Unexpected provider response');
  }
  const { id, model, role, content, stop_reason, stop_sequence, usage } = data;
  return { id, type: 'message', model, role, content, stop_reason, stop_sequence, usage };
}
