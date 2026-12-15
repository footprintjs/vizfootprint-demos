import type { VizToolsPort, VizToolResult } from 'vizfootprint/agent';
import { siteBase } from '../../boot.js';
import type { Sdk } from './port.js';

type Args = Record<string, unknown>;
type Tool = { name: string; description: string; inputSchema: object };
type Call = (name: string, args: Args) => Promise<unknown>;
type Run = (sdk: Sdk, tools: Tool[], call: Call, name: string, args: Args,
  options: { signal: AbortSignal }) => Promise<unknown>;

export async function runAdapter(sdk: Exclude<Sdk, 'native'>, tool: Tool, call: Call, args: Args, signal: AbortSignal) {
  signal.throwIfAborted();
  const url = new URL('frameworks/index.mjs', siteBase()).href;
  const { runTool }: { runTool: Run } = await import(/* @vite-ignore */ url);
  return runTool(sdk, [tool], call, tool.name, args, { signal });
}

/** The analyst's own Agent already chooses and invokes a defined tool. For a
 * second framework, pass its input through that SDK before the same host check. */
export function analystPort(port: VizToolsPort, sdk: Sdk, signal: AbortSignal, current: () => boolean): VizToolsPort {
  return {
    tools: () => port.tools(),
    async call(name, args = {}, context) {
      const tool = port.tools().find(t => t.name === name);
      if (!tool) throw Error('Unknown analyst tool.');
      const land = (requested: string, input: Args) => {
        signal.throwIfAborted();
        if (name !== requested || !current()) throw Error('The dashboard changed. Ask again.');
        return port.call(name, input, context);
      };
      if (sdk === 'native') return land(name, args as Args);
      return await runAdapter(sdk, tool, land, args as Args, signal) as VizToolResult;
    },
  };
}
