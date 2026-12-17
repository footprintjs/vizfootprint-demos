import { createRoot } from 'react-dom/client';
import { lazy, Suspense, useState } from 'react';
import type { SessionView } from 'vizfootprint/ui';
import { Palette } from './Palette.js';
import { Selection } from './Selection.js';
import { openBoard } from './model.js';
import 'vizfootprint/ui/styles.css';
import './style.css';
const Feed = lazy(() => import('./Feed.js'));
const Trends = lazy(() => import('./Trends.js'));
const pages = ['Selection', 'Live data', 'Time and ranges'];
function Lab({ view }: { view: SessionView }) {
  const [tab, set] = useState(location.hash === '#live' ? 1 : 0);
  return (
    <Palette>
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
      {location.protocol !== 'file:' && (
        <p><a href="../execution/" style={{ color: 'inherit' }}>Compare chart execution and sampling</a></p>
      )}
    </Palette>
  );
}
const root = createRoot(document.getElementById('root')!);
openBoard()
  .then((view) => root.render(<Lab view={view} />))
  .catch((e) => root.render(<p role="alert">{String(e)}</p>));
