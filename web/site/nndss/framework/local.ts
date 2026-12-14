import { browserAnthropic } from 'agentfootprint/providers';
import type { AnalystDriver } from '../../../../src/nndss/analyst.js';

export const setupGuide = 'https://github.com/footprintjs/vizfootprint-demos/tree/main/scripts/local-analyst';

/** Only the local Node server annotates the built page. Query parameters
 * cannot enable live calls or change the destination. */
export function localModel() {
  if (location.hostname !== '127.0.0.1') return;
  const model = document.querySelector<HTMLMetaElement>('meta[name="cdc-local-model"]')?.content;
  return model === 'claude-haiku-4-5' ? model : undefined;
}

export function localDriver(signal: AbortSignal, check: () => void): AnalystDriver {
  const model = localModel();
  if (!model) throw Error('Start the local Analyst connector first.');
  // Reuse the AgentFootprint Messages codec. The adapter requires a non-empty
  // string, even for a local transport. None of its headers reach the network.
  const codec = browserAnthropic({
    apiKey: 'local-transport', defaultModel: model, defaultMaxTokens: 2048, parallelToolCalls: false,
    apiUrl: '/api/analyst/messages',
    async _fetch(_url, init) {
      check();
      const response = await fetch('/api/analyst/messages', {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-cdc-analyst': '1' },
        mode: 'same-origin', credentials: 'omit', redirect: 'error', cache: 'no-store', body: init?.body,
        signal: init?.signal ? AbortSignal.any([signal, init.signal]) : signal,
      });
      check();
      if (!response.ok) throw Error('Local Analyst request failed (' + response.status + '). Check the connector and model access.');
      return response;
    },
  });
  const { stream: _stream, ...provider } = codec;
  return { mode: 'live', model, provider };
}
