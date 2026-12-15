import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';

type Args = Record<string, unknown>;

/** The guide supplies a single tool choice. Execution goes through the real
 * Agent, including its tool schema and refusal path. Read the host receipt
 * directly so a scripted reply can never stand in for a dashboard action. */
export async function nativeStep(tool: { name: string; description: string; inputSchema: object },
  call: (name: string, input: Args) => Promise<unknown>, args: Args, signal: AbortSignal) {
  signal.throwIfAborted();
  const name = tool.name.replace(/[.-]/g, '_');
  const provider = mock({
    name: 'cdc-guided',
    respond: request => request.messages.some(m => m.role === 'tool') ? 'Done' : {
      content: '', toolCalls: [{ id: 'guided', name, args }], stopReason: 'tool_use',
    },
  });
  let started = false;
  let receipt: { value: unknown } | undefined;
  const action = defineTool({
    name, description: tool.description, inputSchema: tool.inputSchema as Args,
    async execute(input: Args) {
      signal.throwIfAborted();
      if (started) throw Error('Duplicate guided request.');
      started = true;
      receipt = { value: await call(tool.name, input) };
      return 'The dashboard returned a result.';
    },
  });
  const agent = Agent.create({ provider, model: 'scripted', name: 'cdc-guide' })
    .maxIterations(2).tool(action).build();
  await agent.run({ message: tool.description });
  signal.throwIfAborted();
  if (!receipt) throw Error('The dashboard could not confirm this step.');
  return receipt.value;
}
