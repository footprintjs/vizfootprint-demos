import { tool } from '@langchain/core/tools';

export function bind(entries) {
  const byName = new Map();
  for (const { name, description, inputSchema, execute } of entries.values()) {
    byName.set(name, tool(execute, { name, description, schema: inputSchema }));
  }
  return {
    tools: [...byName.values()],
    invoke: (name, args) => byName.get(name).invoke(args),
  };
}
