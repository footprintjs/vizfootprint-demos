import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { VizTheme, createSessionView, sessionSheetData, sessionSource } from 'vizfootprint-ui';
import { Desk, type DeskProjection } from 'vizfootprint-studio/desk';
import type { Booted } from './bootDashboard.js';
import type { CdcSheet } from './workspace/sheet.js';
import { colorOfState, useNndssCells, useSilences, type NndssDeskData } from '../../src/cells.js';
import { GrammarPanel } from '../../src/GrammarPanel.js';
import type { Sdk } from './framework/port.js';
import { themes } from './framework/themes.js';
import { FrameworkBar, initialSdk } from './framework/FrameworkBar.js';
import { compareCharts, isArea } from './framework/compare.js';
import { mapStore } from './framework/map.js';
import { BrowserAnalyst } from './analyst.js';

const CdcChartIdeas = lazy(() => import('./CdcChartIdeas.js').catch(() => ({
  default: () => <span role="status">Chart suggestions unavailable. Reload to try again.</span>,
})));

const AreaPlot = lazy(() => import('./workspace/AreaPlot.js').catch(() => ({
  default: () => <span role="status">Cell chart unavailable. Choose Area types to use the standard bars.</span>,
})));

export function StaticNndssDesk({ booted, sheet, toolbar, active = true, framework }: {
  framework?: { sdk: Sdk; choose: (sdk: Sdk) => void };
  booted: Booted; sheet?: CdcSheet; toolbar?: HTMLElement | null; active?: boolean;
}): JSX.Element {
  const { surface, rows, geo, checks } = booted;
  const [view] = useState(() => sheet?.view ?? createSessionView(sessionSource(surface.session), { as: 'user', defaultLayout: 'grid' }));
  const [localSdk, setLocalSdk] = useState(initialSdk);
  const sdk = framework?.sdk ?? localSdk;
  const setSdk = framework?.choose ?? setLocalSdk;
  const [companion, setCompanion] = useState<string>(sheet?.sheet.chart ?? 'diseases');
  const [store] = useState(() => sheet?.store ?? mapStore(() => surface.session.cursor()));
  const data: NndssDeskData = { mapScreen: sheet?.marks, onMapFrame: store.publish, cells: rows.cells, series: rows.series, nodes: rows.nodes, edges: rows.edges, netRefused: rows.netRefused, population: rows.population, rateRefused: rows.rateRefused, diseases: rows.diseases, weeks: rows.weeks, absence: rows.absence, grain: rows.grain, geo };
  const area = sheet && isArea(companion);
  const displayed = area ? 'kinds' : companion;
  const silences = useSilences(data);
  const openPanel = useRef<DeskProjection['openAside']>();
  function useCharts(desk: DeskProjection) {
    useLayoutEffect(() => {
      openPanel.current = desk.openAside;
      return () => { openPanel.current = undefined; };
    }, [desk]);
    const cells = useNndssCells(desk, area ? {
      ...data,
      renderArea: props => <Suspense fallback={<span role="status">Loading chart…</span>}>
        <AreaPlot {...props} assistant={sheet.assistant} chart={companion} />
      </Suspense>,
    } : data);
    return compareCharts(cells, displayed);
  }
  const controls = <FrameworkBar assistant={sheet?.assistant} onChat={() => openPanel.current?.('analyst')} onIdeas={() => openPanel.current?.('ideas')} sdk={sdk} onSdk={setSdk} port={surface.port} store={store} view={view} companion={companion} onChart={setCompanion} />;
  return (
    <VizTheme mode="light" tokens={themes[sdk]} className="cdc-workspace">
    {sheet ? active && toolbar && createPortal(controls, toolbar) : controls}
    <Desk
      // the session is already built, so the desk takes the LIVE view and the
      // page owns its lifetime — the factory form exists for a front slot, and
      // this page's front door is the site's index
      view={view}
      charts={useCharts}
      menu={(desk, own) => [{ id: 'analyst', label: 'Open Analyst', onSelect: () => desk.openAside('analyst') }, ...own]}
      silences={{
        groups: silences,
        colorOf: colorOfState,
        heading: (
          <>
            Week ending {data.weeks[data.weeks.length - 1] ?? ''}, every area regardless of the selection. CDC's flags, in our words: <b>not-configured</b> — not reportable there (stop looking); <b>unavailable</b> — the jurisdiction could not send it (go ask); <b>withheld</b> — CDC has it and did not print it; <b>unknown</b> — nothing said.
          </>
        ),
      }}
      data={{
        table: 'cells',
        // the Sheet's window, answered by the session's own view-query port —
        // the served desk asks the same question through `/api/window`. The
        // TABLE is the desk's to name: `cells`, and every table an act cut.
        sheet: (_columns, table) => sessionSheetData(surface.session, { table }),
        checks,
      }}
      story={{ declared: rows.declared?.dashboard, author: 'the desk', emptyNote: 'No bookmarks named on this lineage yet — name a bookmark in the time strip and it becomes a section here.' }}
      // The analyst shares the chart session, including its commit history.
      aside={[
        { id: 'ideas', label: 'Ideas', title: 'Chart ideas', render: (desk) => !active ? <p>Activate this sheet to explore charts.</p> : (
          <Suspense fallback={<span role="status">Loading chart suggestions…</span>}>
            <CdcChartIdeas desk={desk} cells={rows.cells} geo={geo} />
          </Suspense>
        ) },
        { id: 'analyst', label: '🧭 Analyst', title: 'Analyst', render: (projection) => !active ? <p>Activate this sheet to ask a question.</p> : <BrowserAnalyst assistant={sheet?.assistant} map={store} companion={displayed} presentation={companion} key={sdk} sdk={sdk} surface={surface} desk={projection} /> },
      ]}
      reports={(desk, own) => [
        {
          id: 'grammar',
          title: 'Grammar',
          icon: '✍',
          badge: rows.grammar.verbs.length,
          content: <GrammarPanel grammar={rows.grammar} views={desk.state.views} encodings={desk.state.encodings} columns={desk.columns} links={desk.state.links} rules={desk.state.rules} policy={desk.state.encodingPolicy} labels={Object.fromEntries(desk.state.views.map((v) => [v.viewId, desk.label(v.viewId)]))} readOnly={desk.readOnly} onLink={(edge) => void desk.view.link(edge, `${desk.label(edge.source)} ${edge.kind} → ${desk.label(edge.target)}: ${edge.response ?? 'back to the rule'}`)} />,
        },
        ...own,
      ]}
    />
    </VizTheme>
  );
}
