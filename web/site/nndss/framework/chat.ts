import { mapSummary, type MapStore } from './map.js';
import { checkedPort } from './approval.js';
import { createBrowserDesk } from '../../../../src/nndss/browserDesk.js';
import type { NndssSurface } from '../../../../src/nndss/session.js';
import { analystPort } from './toolRoute.js';
import type { Sdk } from './port.js';
import { localDriver } from './local.js';

/** One conversation, owned by a mounted panel. Re-check the cursor after
 * model and SDK waits. A new framework or mode starts a fresh conversation. */
export function chatSession(surface: NndssSurface, sdk: Sdk, live: boolean, signal: AbortSignal,
  screen: () => { companion: string; readOnly: boolean }, map: MapStore) {
  let start = screen();
  const stable = () => start === screen() && !start.readOnly;
  const checked = checkedPort(surface.port, () => surface.session.cursor(), signal,
    live ? prompt => window.confirm(prompt) : undefined, stable);
  const port = analystPort(checked.port, sdk, signal, checked.current);
  const desk = createBrowserDesk({ ...surface, port }, undefined, undefined, {
    ...(live && { driver: localDriver(signal, checked.check) }),
    scope: { describeMap: () => mapSummary(map), visible: () => ['map', start.companion], check: checked.check },
  });
  return {
    ...desk,
    send(message: string) {
      start = screen();
      checked.begin();
      return desk.send(message);
    },
  };
}
