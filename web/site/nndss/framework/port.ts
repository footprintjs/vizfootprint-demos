import type { WorkspaceTurn } from 'vizfootprint-studio/workspace';
import { whatLanded, type VizToolsPort } from 'vizfootprint/agent';
import { nativeStep } from './native.js';
import { runAdapter } from './toolRoute.js';
import { readContext, type Context } from './context.js';
import { mapLeader, type Leader, type MapStore, type Snapshot } from './map.js';

export const sdks = {
  native: 'AgentFootprintJS (native)', strands: 'Strands Agents', langchain: 'LangChain', langgraph: 'LangGraph', mistral: 'Mistral',
};
export type Sdk = keyof typeof sdks;
type Args = Record<string, unknown>;
type Tool = { name: string; description: string; inputSchema: object };
const measure: Tool = {
  name: 'desk.leading_region',
  description: 'Compare reported case counts among coloured regions on the mounted map.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
};

export type Offer = {
  picture?: WorkspaceTurn; snapshot: Snapshot; leader: Leader; context: Context; selected: boolean; sdk: Sdk;
};
export function runner(port: VizToolsPort, store: MapStore, sdk: Sdk, signal: AbortSignal, picture?: WorkspaceTurn) {
  const native = port.tools();
  async function invoke(snapshot: Snapshot, name: string, args: Args) {
    const tool = name === measure.name ? measure : native.find(t => t.name === name);
    if (!tool) throw Error('This dashboard does not offer that tool.');
    const call = async (requested: string, input: Args) => {
      signal.throwIfAborted();
      if ((picture && !picture.current()) || !store.matches(snapshot) || name !== requested) throw Error('The map changed.');
      if (name === measure.name) return mapLeader(snapshot.frame);
      return port.call(name, input);
    };
    return sdk === 'native'
      ? nativeStep(tool, call, args, signal)
      : runAdapter(sdk, tool, call, args, signal);
  }
  return {
    async inspect(snapshot: Snapshot, previous?: Context): Promise<Offer> {
      const info = readContext(await invoke(snapshot, 'viz.whats_here', {
        of: ['activeSelections', 'selectedRowCount', 'asOf'],
        ...(previous && { since: previous.asOf }),
      }) as Args, previous);
      const leader = await invoke(snapshot, measure.name, {}) as Leader | null;
      if (!leader) throw Error('No reported values to compare here.');
      if (!store.matches(snapshot)) throw Error('The map changed.');
      const selected = info.activeSelections.some(item => item.viewId === 'map' && item.field === 'jurisdiction'
        && item.kind === 'point' && item.value === leader.name);
      return { picture, snapshot, leader, selected, context: info, sdk };
    },
    async accept(offer: Offer) {
      if (offer.picture !== picture || offer.sdk !== sdk || offer.snapshot.frame.readOnly || offer.selected || offer.leader.tied) throw Error('Request a new comparison.');
      const landed = await invoke(offer.snapshot, 'viz.dispatch', {
        verb: 'select', viewId: 'map', field: 'jurisdiction', value: offer.leader.name,
        intent: 'Focus on the leading mapped area by reported cases', asOf: offer.context.asOf,
      }) as Args;
      const id = whatLanded(landed)?.commit;
      if (!id) throw Error('No selection confirmed. Check the current view.');
      return id;
    },
  };
}
