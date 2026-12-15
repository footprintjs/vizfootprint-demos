import type { WorkspaceSheetAssistant } from 'vizfootprint-studio/workspace';
import { useLayoutEffect, useRef, useState } from 'react';
import { chipWords } from 'vizfootprint-ui';
import type { DeskProjection } from 'vizfootprint-studio/desk';
import type { NndssSurface } from '../../../src/nndss/session.js';
import { keyStore } from '../../../src/nndss/key.js';
import { AnalystPanel, type AnalystHost } from '../../src/AnalystPanel.js';
import { asServedRecording } from '../../src/ServedLens.js';
import { chatSession } from './framework/chat.js';
import { localModel, setupGuide } from './framework/local.js';
import { sdks, type Sdk } from './framework/port.js';

import type { MapStore } from './framework/map.js';

type Props = { assistant?: WorkspaceSheetAssistant; map: MapStore; surface: NndssSurface; desk: DeskProjection; sdk: Sdk; companion: string; presentation: string };

export function BrowserAnalyst({ assistant, map, surface, desk, sdk, companion, presentation }: Props): JSX.Element {
  const [live, setLive] = useState(false);
  const [host, setHost] = useState<AnalystHost>();
  const [cleanup, setCleanup] = useState('');
  const model = localModel();
  // The area charts share the 'kinds' address. A style switch still changes the screen.
  const screen = useRef({ companion, presentation, readOnly: desk.readOnly });
  useLayoutEffect(() => {
    screen.current = { companion, presentation, readOnly: desk.readOnly };
  }, [companion, presentation, desk.readOnly]);
  useLayoutEffect(() => {
    const controller = new AbortController();
    const chat = chatSession(surface, sdk, live, controller.signal, () => screen.current, map, assistant);
    setHost({
      load: async () => chat.wire(),
      send: async message => { await chat.send(message); },
      clear: async () => chat.forget(),
      recording: async turn => {
        const saved = chat.recording(turn);
        return saved === undefined ? null : asServedRecording(saved);
      },
    });
    return () => controller.abort();
  }, [surface, sdk, live, map, assistant]);
  if (!host) return <p>Opening Analyst…</p>;
  const mode = <section className="fw-connect" aria-label="Analyst connection">
    <strong>Tools · {sdks[sdk]}</strong>
    <p>AgentFootprint runs the chat. Changing mode or framework starts a fresh chat and keeps the dashboard history.</p>
    {!live && <p>Sending any message runs a fixed example. It selects Pertussis, analyzes cases by area and saves a bookmark.</p>}
    {model ? <>
      <p>Live questions send your message, recent chat and chart evidence to Anthropic through this computer. Your account pays for the calls.</p>
      <button type="button" onClick={() => { setHost(undefined); setLive(!live); }}>
        {live ? 'Switch to scripted chat' : 'Enable live Claude Haiku'}
      </button>
    </> : <>
      <p>To ask your own questions, <a href={setupGuide} target="_blank" rel="noreferrer">run the local Claude connector</a>.</p>
      <details><summary>Previously saved a key here?</summary>
        <p>This page no longer reads saved keys. You can remove the old entry from this browser.</p>
        <button type="button" onClick={() => setCleanup(keyStore().clear()
          ? 'Unable to clear site storage. Check your browser settings.' : 'Removal requested for the old key.')}>Forget old key</button>
        <span role="status">{cleanup}</span>
      </details>
    </>}
  </section>;
  return <AnalystPanel key={sdk + String(live)} host={host} readOnly={desk.readOnly} beside={mode}
    onTurn={() => void desk.view.refresh()}
    onScreen={{ selections: desk.state.selections.map(sel => desk.label(sel.viewId) + ': ' + chipWords(sel)), cursor: desk.state.cursor }}
    describeCommit={desk.describeCommit} onSeek={id => void desk.view.seek(id)} onBookmark={desk.seekBookmark} />;
}
