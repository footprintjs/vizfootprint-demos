import type { WorkspaceSheetAssistant } from 'vizfootprint-studio/workspace';
import { mapSummary, type MapStore } from './map.js';
import { checkedPort } from './approval.js';
import { createBrowserDesk } from '../../../../src/nndss/browserDesk.js';
import type { NndssSurface } from '../../../../src/nndss/session.js';
import { analystPort } from './toolRoute.js';
import type { Sdk } from './port.js';
import { analystScreen } from './rendered.js';
import { localDriver } from './local.js';

/** One conversation, owned by a mounted panel. Re-check the cursor after
 * model and SDK waits. A new framework or mode starts a fresh conversation. */
export function chatSession(surface: NndssSurface, sdk: Sdk, live: boolean, signal: AbortSignal,
  screen: () => { companion: string; readOnly: boolean }, map: MapStore, assistant?: WorkspaceSheetAssistant) {
  const observations = analystScreen();
  let start = screen();
  let epoch: AbortSignal | undefined;
  let packet: string | undefined;
  let summary: string | undefined;
  const stable = () => !epoch?.aborted && start === screen() && !start.readOnly;
  const checked = checkedPort(surface.port, () => surface.session.cursor(), signal,
    live ? prompt => window.confirm(prompt) : undefined, stable);
  const port = analystPort(checked.port, sdk, signal, checked.current);
  const desk = createBrowserDesk({ ...surface, port }, undefined, undefined, {
    ...(live && { driver: localDriver(signal, checked.check) }),
    scope: {
      describeMap: () => summary, describeCharts: () => packet,
      visible: () => ['map', start.companion], check: checked.check,
    },
  });
  return {
    ...desk,
    forget() { observations.reset(); return desk.forget(); },
    async send(message: string) {
      start = screen();
      // The Analyst may trim its history. Always send a fresh full screen here.
      const picture = assistant?.prepare(false);
      epoch = picture?.signal;
      const visible = map.current();
      const text = mapSummary(map);
      const readout = visible?.cursor && map.matches(visible) && !visible.frame.readOnly
        ? { cursor: visible.cursor, summary: text } : undefined;
      const frame = picture && observations.prepare(picture.packet, readout);
      summary = frame?.includesMap ? undefined : text;
      packet = frame?.json;
      checked.begin(picture?.current);
      const reply = await desk.send(message);
      if (frame && reply.transcript.at(-1)?.role === 'analyst' &&
          reply.transcript.at(-2)?.context?.endsWith(frame.json)) frame.accept();
      return reply;
    },
  };
}
