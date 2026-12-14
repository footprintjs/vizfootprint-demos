import { tool } from '@strands-agents/sdk';

export function bind(entries) {
  const byName = new Map();
  for (const { name, description, inputSchema, execute } of entries.values()) {
    byName.set(name, tool({ name, description, inputSchema, callback: execute }));
  }
  return {
    tools: [...byName.values()],
    invoke: (name, args) => byName.get(name).invoke(args),
  };
}
