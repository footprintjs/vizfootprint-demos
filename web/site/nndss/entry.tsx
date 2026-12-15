import { lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import 'vizfootprint-ui/styles.css';
import 'storydeck/storydeck.css';
import { Broken, Reading, sentenceOf } from '../boot.js';
import { boot, type Booted } from './bootDashboard.js';
import { StaticNndssDesk } from './CdcDesk.js';

const MapExamples = lazy(() => import('./maps/MapExamples.js').catch(() => ({
  default: () => <p role="alert">Map examples could not load. <a href="./">Open the CDC dashboard</a></p>,
})));
const example = new URL(location.href).searchParams.get('example');
const MultiSheet = lazy(() => import('./workspace/Workbook.js'));
const workspace = new URL(location.href).searchParams.get('workspace') === '1';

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
    {example ? <Suspense fallback={<p role="status">Opening map examples…</p>}><MapExamples /></Suspense>
      : workspace ? <Suspense fallback={<p role="status">Opening workspace…</p>}><MultiSheet /></Suspense> : <Page />}
  </StrictMode>,
);
