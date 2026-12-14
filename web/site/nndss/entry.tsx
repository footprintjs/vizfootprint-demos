/**
 * The public CDC page needs only static files. The optional local connector
 * enables live Analyst turns through an explicitly started Node server.
 * Both modes use one session for the person's and analyst's actions.
 *
 * The boot, in the order the server does it:
 *   1. the four committed CSVs — the snapshot, the denominator and the graph's
 *      two — over http, through the library's source port
 *   2. the ETL, unchanged — it was always pure
 *   3. the dashboard, validated, and the two layout acts landed as commits
 *   4. a session view over an IN-PROCESS session (`sessionSource`), not a poll
 */
import { StrictMode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { VizTheme, createSessionView, sessionSheetData, sessionSource, type GeoFeatureCollection } from 'vizfootprint-ui';
import 'vizfootprint-ui/styles.css';
import 'storydeck/storydeck.css';
import { Desk, type DeskProjection } from 'vizfootprint-studio/desk';
import { loadGeoOverHttp, loadNndssOverHttp } from '../../../src/nndss/http.js';
import { nndssRows } from '../../../src/nndss/rows.js';
import { openNndssSurfaceAsync, type NndssSurface } from '../../../src/nndss/session.js';
import type { RowsPayload } from '../../src/App.js';
import { colorOfState, useNndssCells, useSilences, type NndssDeskData } from '../../src/cells.js';
import { GrammarPanel } from '../../src/GrammarPanel.js';
import { Broken, Reading, sentenceOf, siteBase } from '../boot.js';
import { themes } from './framework/themes.js';
import { FrameworkBar, initialSdk } from './framework/FrameworkBar.js';
import { compareCharts } from './framework/compare.js';
import { mapStore } from './framework/map.js';
import { BrowserAnalyst } from './analyst.js';

/** What the boot produces: a live session, the rows it will draw, the shapes, and the data checks. */
interface Booted {
  readonly surface: NndssSurface;
  readonly rows: RowsPayload;
  readonly geo: GeoFeatureCollection;
  readonly checks: readonly string[];
}

/**
 * The whole start-up. It is `async` and it is one function on purpose: the
 * order is the contract — the graph has no positions until the layout acts
 * land, and the rows payload is read at the one moment no clause can exist.
 *
 * WHY the cast on the payload: `nndssRows` builds the object the wire carries,
 * and the served cockpit types it on arrival with exactly this cast
 * (`await res.json() as RowsPayload`). Making the same crossing without a wire
 * does not make it a different crossing, and inventing a second typed shape
 * for it would be the second copy this page exists to avoid.
 */
async function boot(): Promise<Booted> {
  const base = siteBase();
  const [{ tables, graph }, geo] = await Promise.all([loadNndssOverHttp(base), loadGeoOverHttp(base)]);
  const surface = await openNndssSurfaceAsync(tables, graph);
  return { surface, rows: nndssRows(surface) as unknown as RowsPayload, geo: geo as unknown as GeoFeatureCollection, checks: await surface.dashboard.lintData() };
}

function StaticNndssDesk({ booted }: { readonly booted: Booted }): JSX.Element {
  const { surface, rows, geo, checks } = booted;
  const [view] = useState(() => createSessionView(sessionSource(surface.session), { as: 'user', defaultLayout: 'grid' }));
  const [sdk, setSdk] = useState(initialSdk);
  const [companion, setCompanion] = useState('diseases');
  const [store] = useState(() => mapStore(() => surface.session.cursor()));
  const data: NndssDeskData = { onMapFrame: store.publish, cells: rows.cells, series: rows.series, nodes: rows.nodes, edges: rows.edges, netRefused: rows.netRefused, population: rows.population, rateRefused: rows.rateRefused, diseases: rows.diseases, weeks: rows.weeks, absence: rows.absence, grain: rows.grain, geo };
  const silences = useSilences(data);
  const openChat = useRef<() => void>();
  function useCharts(desk: DeskProjection) {
    useLayoutEffect(() => {
      openChat.current = () => desk.openAside('analyst');
      return () => { openChat.current = undefined; };
    }, [desk]);
    return compareCharts(useNndssCells(desk, data), companion);
  }
  return (
    <VizTheme mode="light" tokens={themes[sdk]} className="cdc-workspace">
    <FrameworkBar onChat={() => openChat.current?.()} sdk={sdk} onSdk={setSdk} port={surface.port} store={store} view={view} companion={companion} onChart={setCompanion} />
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
      aside={[{ id: 'analyst', label: '🧭 Analyst', title: 'Analyst', render: (projection) => <BrowserAnalyst map={store} companion={companion} key={sdk} sdk={sdk} surface={surface} desk={projection} /> }]}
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

function Page(): JSX.Element {
  const [state, setState] = useState<{ readonly status: 'reading' } | { readonly status: 'broken'; readonly sentence: string } | { readonly status: 'ready'; readonly booted: Booted }>({ status: 'reading' });

  useEffect(() => {
    let live = true;
    void boot()
      .then((booted) => live && setState({ status: 'ready', booted }))
      .catch((e: unknown) => live && setState({ status: 'broken', sentence: sentenceOf(e) }));
    return () => {
      live = false;
    };
  }, []);

  if (state.status === 'reading') return <Reading what="the CDC snapshot (8.4 MB) and the state outlines" />;
  if (state.status === 'broken') return <Broken sentence={state.sentence} />;
  return <StaticNndssDesk booted={state.booted} />;
}

const mount = document.getElementById('root');
if (mount === null) throw new Error('the page has no #root to mount into');
createRoot(mount).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);
