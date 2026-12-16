import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Recipe } from './contract.js';
import { catalog, groups, type Entry } from './registry.js';
import { Exhibit, type Access } from './Exhibit.js';
import 'vizfootprint-ui/styles.css';
import './catalog.css';

function View({ entry, sharing, share }: { entry: Entry } & Access) {
  const [recipe, show] = useState<Recipe>();
  const [failed, report] = useState(false);
  useEffect(() => {
    let current = true;
    entry.load().then(
      (module) => {
        if (current) show(module.default);
      },
      () => {
        if (current) report(true);
      },
    );
    return () => {
      current = false;
    };
  }, [entry]);
  if (failed) return <p role="alert">The example could not load. Reopen this page to retry.</p>;
  return recipe ? <Exhibit {...{ entry, recipe, sharing, share }} /> : <p role="status">Loading {entry.name}…</p>;
}

function Navigation({ entry }: { entry: Entry }) {
  const [filter, change] = useState('');
  useEffect(() => {
    const active = document.querySelector<HTMLAnchorElement>('.links a[aria-current]');
    active?.scrollIntoView({ block: 'nearest' });
  }, [entry]);
  const query = filter.trim().toLowerCase();
  const found = catalog.filter((item) =>
    [item.id, item.name, item.section].some((s) => s.toLowerCase().includes(query)),
  );
  return (
    <>
      <nav aria-label="Chart catalog">
        <label htmlFor="filter">
          Examples <span>{found.length}</span>
        </label>
        <input
          id="filter"
          type="search"
          aria-label="Find a chart"
          placeholder="Find a chart"
          value={filter}
          onChange={(e) => change(e.target.value)}
        />
        <div className="links">
          {groups.map((group) => {
            const rows = found.filter((item) => item.section === group);
            return (
              rows.length > 0 && (
                <section key={group}>
                  <h2>{group}</h2>
                  {rows.map((item) => (
                    <a key={item.id} href={'#' + item.id} aria-current={entry === item ? 'page' : undefined}>
                      {item.name}
                    </a>
                  ))}
                </section>
              )
            );
          })}
          {!found.length && <p>No matching charts.</p>}
        </div>
      </nav>
      <select
        aria-label="Chart type"
        className="picker"
        value={entry.id}
        onChange={(e) => {
          location.hash = e.target.value;
        }}
      >
        {groups.map((group) => (
          <optgroup key={group} label={group}>
            {catalog
              .filter((item) => item.section === group)
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </>
  );
}

const current = () => catalog.find((item) => item.id === location.hash.slice(1)) ?? catalog[0]!;
function App() {
  const [sharing, share] = useState(true);
  const [entry, show] = useState(current);
  useEffect(() => {
    const changed = () => show(current());
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  return (
    <>
      <header>
        <div className="brand">
          <svg width="31" height="31" viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="#5634c5" />
            <path d="M7 9l8 14 10-17" fill="none" stroke="white" strokeWidth="3" strokeLinejoin="round" />
            <circle cx="23" cy="23" r="3" fill="#96eed9" />
          </svg>
          VizFootprint <span>Chart catalog</span>
        </div>
        {location.protocol !== 'file:' && <a href="https://footprintjs.github.io/vizfootprint/demos/">All demos</a>}
      </header>
      <main>
        <Navigation entry={entry} />
        <View key={entry.id} entry={entry} sharing={sharing} share={share} />
      </main>
    </>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
