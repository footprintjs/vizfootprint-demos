import { toolToJSON } from '@mistralai/mistralai/models/components/tool.js';
import { functionCallFromJSON } from '@mistralai/mistralai/models/components/functioncall.js';

export function bind(entries) {
  const tools = Array.from(entries.values(), ({ name, description, inputSchema }) =>
    JSON.parse(toolToJSON({
      type: 'function', function: { name, description, parameters: inputSchema },
    })));
  return {
    tools,
    async invoke(name, args) {
      // Mistral Chat calls carry an object or JSON string. The host executes the function.
      const parsed = functionCallFromJSON(JSON.stringify({ name, arguments: JSON.stringify(args) }));
      if (!parsed.ok) throw new TypeError('Invalid Mistral function call');
      const input = parsed.value.arguments;
      return entries.get(parsed.value.name).execute(
        typeof input === 'string' ? JSON.parse(input) : input,
      );
    },
  };
}
