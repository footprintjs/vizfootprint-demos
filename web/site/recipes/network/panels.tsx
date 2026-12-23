/** What stands beside the map: what is on it now, and the code. */
import { useEffect, useState } from 'react';
import type { SessionViewState } from 'vizfootprint/ui';
import type { Walk } from '../../network-page/steps';
import type { Cafe } from './session';
import type { Fault } from './shop';
import { faultWords, reachedBy, walkWords } from './words';

export function Found({ walk }: { readonly walk: Walk | undefined }) {
  const names = walk ? reachedBy(walk) : [];
  if (!walk) return null;
  return <section className="card" aria-labelledby="found">
    <h2 id="found">{walkWords(walk)}</h2>
    {names.length > 0 && <ul className="names">{names.map((name) => <li key={name}>{name}</li>)}</ul>}
  </section>;
}

/** What is broken in the part of the map that is open. `where` is a department or a thing. */
export function Faults({ cafe, state, where }: { readonly cafe: Cafe; readonly state: SessionViewState; readonly where: string | undefined }) {
  const [found, setFound] = useState<{ readonly where: string | undefined; readonly list?: readonly Fault[] }>();
  useEffect(() => {
    let current = true;
    const show = (list?: readonly Fault[]) => { if (current) setFound({ where, list }); };
    // a list that could not be read is said, and never shown as "no open fault"
    cafe.openFaults().then(show, () => show());
    return () => { current = false; };
  }, [cafe, state.selections, where]);
  if (!found) return null;
  const { list } = found;
  return <section className="card" aria-labelledby="faults">
    <h2 id="faults">{list ? faultWords(list.length, found.where) : 'The faults could not be read.'}</h2>
    {!!list?.length && <ul className="faults">{list.map(({ fault, place }) => <li key={fault}><b>{fault}</b> {place}</li>)}</ul>}
  </section>;
}

const SOURCE = 'https://github.com/footprintjs/vizfootprint-demos/blob/main/web/site/recipes/network/';

export function Code({ file, code, children }: { readonly file: string; readonly code: string; readonly children: string }) {
  return <section className="card" aria-labelledby="code">
    <h2 id="code">{children}</h2>
    <p><a href={SOURCE + file}>{file}</a> as it runs here, all {code.trimEnd().split('\n').length} lines of it.</p>
    <pre tabIndex={0} role="region" aria-label={file}><code>{code.trimEnd()}</code></pre>
  </section>;
}
