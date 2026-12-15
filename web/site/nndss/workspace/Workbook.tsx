import { useLayoutEffect, useRef, useState } from 'react';
import { DashboardContextProvider } from 'vizfootprint-ui/context';
import { useSessionView, VizTheme } from 'vizfootprint-ui';
import { createWorkspaceAssistant, DashboardWorkspace, type WorkspaceFigure } from 'vizfootprint-studio/workspace';
import { StaticNndssDesk } from '../CdcDesk.js';
import { themes } from '../framework/themes.js';
import type { Sdk } from '../framework/port.js';
import { initialSdk } from '../framework/FrameworkBar.js';
import { openDashboard, sheets, sourceVersion, type CdcSheet } from './sheet.js';
import { capture, Story } from './story.js';
import './workspace.css';

function Dashboard({ sheet, active, toolbar, framework }: {
  sheet: CdcSheet; active: boolean; toolbar: HTMLElement | null;
  framework: { sdk: Sdk; choose: (sdk: Sdk) => void };
}) {
  const state = useSessionView(sheet.view);
  return <DashboardContextProvider context={sheet.context} cursor={state.cursor} dataVersion={sourceVersion}>
    <StaticNndssDesk sheet={sheet} booted={sheet.booted} framework={framework} toolbar={toolbar} active={active} />
  </DashboardContextProvider>;
}

export default function Workbook() {
  const [assistant] = useState(createWorkspaceAssistant);
  const [active, setActive] = useState<string>(sheets[0].id);
  const [toolbar, setToolbar] = useState<HTMLDivElement | null>(null);
  const live = useRef(new Map<string, CdcSheet>());
  const [figures, setFigures] = useState<WorkspaceFigure[]>([]);
  const [showing, setShowing] = useState(false);
  const [notice, setNotice] = useState('');
  const [theme, setTheme] = useState(initialSdk);
  useLayoutEffect(() => {
    assistant.activate(showing ? null : active);
  }, [assistant, active, showing]);
  useLayoutEffect(() => () => assistant.activate(null), [assistant]);

  function save() {
    const current = live.current.get(active);
    const figure = current && capture(current);
    if (!figure) return setNotice('Open a current map with a single leader to save.');
    setFigures(old => [...old.filter(f => f.citation.sheetId !== active), figure]);
    setNotice('Saved ' + figure.label);
  }
  const saved = figures.some(f => f.citation.sheetId === active);
  return <VizTheme mode="light" className="cdc-book" tokens={themes[theme]}>
    <div ref={setToolbar} />
    <DashboardWorkspace<CdcSheet> sheets={sheets} activeId={active} scope={sourceVersion}
      onActivate={id => { assistant.activate(id); setActive(id); setNotice(''); }}
      openSheet={async options => {
        const held = await openDashboard(options, assistant);
        live.current.set(options.id, held.value);
        return { ...held, dispose() { live.current.delete(options.id); held.dispose(); } };
      }}
      renderDashboard={(sheet, _, current) =>
        <Dashboard sheet={sheet} framework={{ sdk: theme, choose: setTheme }} active={current && !showing} toolbar={toolbar} />}
      tools={<div className="cdc-save">
        <span role="status">{notice}</span>
        <button type="button" onClick={save}>{saved ? 'Update saved map' : 'Save map'}</button>
        <button type="button" disabled={!figures.length}
          onClick={() => { assistant.activate(null); setShowing(true); }}>View story ({figures.length})</button>
      </div>} />
    {showing && <Story figures={figures} close={() => setShowing(false)} />}
  </VizTheme>;
}
