import { whatLanded, type VizToolsPort } from 'vizfootprint/agent';

type Input = Record<string, unknown>;
type At = string | null;
type Request = (label: string) => boolean;

function decide(name: string, input: Input, approve: Request) {
  if (['viz.whats_here', 'viz.why', 'viz.compare'].includes(name)) return true;
  // The path tool can also archive, discard, adopt and switch. The local
  // Analyst has no authority to change branches, even through a dispatch.
  if (name === 'viz.paths') return input.action === 'list';
  if (name === 'viz.dispatch') {
    if (!['select', 'filter', 'reencode'].includes(String(input.verb))) return false;
  } else if (!['viz.declare_analysis', 'viz.bookmark', 'viz.propose_chart'].includes(name)) {
    return false;
  }
  const description = JSON.stringify(input, null, 2);
  return description.length <= 650 && approve('Allow ' + name + ' on this dashboard?\n' + description);
}

export function checkedPort(source: VizToolsPort, cursor: () => At, signal: AbortSignal, approve?: Request, stable: () => boolean = () => true) {
  let expected = cursor();
  let initialPicture: (() => boolean) | undefined;
  const current = () => !signal.aborted && stable() && cursor() === expected && (!initialPicture || initialPicture());
  const check = () => {
    if (!current()) throw Error('The dashboard changed. Ask again from the current view.');
  };
  const port: VizToolsPort = {
    tools: () => source.tools(),
    async call(name, input = {}, ctx) {
      check();
      if (approve && !decide(name, input as Input, approve))
        return { ok: false, reason: 'DECLINED', detail: 'This action was not approved. Nothing changed.' };
      check();
      const result = await source.call(name, input, ctx);
      const id = whatLanded(result)?.commit;
      // Returning to the same cursor can leave a different rendered snapshot.
      // Only a new commit by this tool supersedes the picture the Analyst saw.
      if (id?.trim() && id !== expected && id === cursor() &&
          ['viz.dispatch', 'viz.declare_analysis', 'viz.propose_chart'].includes(name)) {
        expected = id;
        initialPicture = undefined;
      }
      check();
      return result;
    },
  };
  function begin(matchesPicture?: () => boolean) {
    signal.throwIfAborted();
    expected = cursor();
    initialPicture = matchesPicture;
    check();
  }
  return { port, current, check, begin };
}
