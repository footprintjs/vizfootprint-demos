import { START, END, StateGraph, StateSchema } from '@langchain/langgraph';
import { z } from 'zod';
import { bind as structuredTools } from './langchain.mjs';

const Dispatch = new StateSchema({
  name: z.string(),
  args: z.unknown(),
  result: z.unknown(),
});

export function bind(entries) {
  const { tools, invoke } = structuredTools(entries);
  const graph = new StateGraph(Dispatch)
    .addNode('dispatch', async ({ name, args }) => ({ result: await invoke(name, args) }))
    .addEdge(START, 'dispatch')
    .addEdge('dispatch', END)
    .compile();
  return {
    tools,
    invoke: async (name, args) => (await graph.invoke({ name, args })).result,
  };
}
