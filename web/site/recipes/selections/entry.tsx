import { createRoot } from 'react-dom/client';
import { lazy, Suspense, useState } from 'react';
import type { SessionView } from 'vizfootprint/ui';
import { Selection } from './Selection.js';
import { openBoard } from './model.js';
import 'vizfootprint/ui/styles.css';
import './style.css';
const Feed = lazy(() => import('./Feed.js'));
const Trends = lazy(() => import('./Trends.js'));
const pages = ['Selection', 'Live data', 'Time and ranges'];
function Lab({ view }: { view: SessionView }) {
  const [tab, set] = useState(0);
  return (
    <main>
      <header>
        <strong>
          VizFootprint <span>/</span> Chart lab
        </strong>
        <small>Interactive example · synthetic samples</small>
      </header>
      <h1>
        {
          [
            'What changed in this group?',
            'When updates arrive out of order',
            'Where did latency cross the target?',
          ][tab]
        }
      </h1>
      <nav aria-label="Examples">
        {pages.map((p, i) => (
          <button aria-pressed={tab === i} key={i} onClick={() => set(i)}>
            {p}
          </button>
        ))}
      </nav>
      <Suspense fallback={<p>Loading example…</p>}>
        {tab === 0 ? <Selection view={view} /> : tab === 1 ? <Feed /> : <Trends />}
      </Suspense>
    </main>
  );
}
const root = createRoot(document.getElementById('root')!);
openBoard()
  .then((view) => root.render(<Lab view={view} />))
  .catch((e) => root.render(<p role="alert">{String(e)}</p>));
