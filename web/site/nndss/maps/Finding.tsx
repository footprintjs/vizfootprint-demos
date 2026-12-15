import { useState } from 'react';
import { readNoteCitation, type NoteCitationGrant } from 'vizfootprint/session';
import { selfSelectedSet, useSessionView, useViewInteractions } from 'vizfootprint-ui';
import { usePeriod, type MapSession } from './session.js';
import type { Observation } from './periods.js';

function words(row: Observation) {
  return row.region + ' · ' + row.period + ' · ' + row.value.toLocaleString('en-US') + ' cases over ' + row.cells + ' reported weeks';
}

/** Only the two explicit selections may identify a single public observation. */
async function verify(session: MapSession, id: string, text: string) {
  const grant: NoteCitationGrant = {
    session: session.record, reader: 'user', revision: session.series.overall.revision, allowGroups: true,
    allows: (address, field) => (address === 'period' && field === 'period') || (address === 'Map' && field === 'region'),
    allowsRows: (address, table, key) => (address === 'period' || address === 'Map') && table === 'areas' && key === 'id',
  };
  const cited = await readNoteCitation(session.record, id, 0, { as: 'user', currentGrant: () => grant });
  if (!cited.ok || cited.rowIds.length !== 1) return false;
  const row = session.observations.find(r => r.id === cited.rowIds[0]);
  return row && words(row) === text;
}

export function Finding({ session }: { session: MapSession }) {
  const { view, observations } = session;
  const state = useSessionView(view);
  const { period } = usePeriod(session);
  const map = useViewInteractions(view, 'Map');
  const { values } = selfSelectedSet(map.selection);
  const picked = values.length === 1 && observations.find(r => r.region === values[0] && r.period === period);
  const filtered = state.selections.some(s => s.value != null && s.viewId !== 'period' && s.viewId !== 'Map');
  const cite = state.selections.find(s => s.commitId === state.cursor)?.commitId;
  const saved = state.notebook?.at(-1)?.words[0];
  const [failure, warn] = useState('');
  const [waiting, busy] = useState(false);

  async function run(action: () => Promise<void>) {
    warn('');
    busy(true);
    try { await action(); }
    catch { warn('Could not verify this finding. Pick a measured area and try again.'); }
    finally { busy(false); }
  }
  async function save() {
    if (!picked || !cite || filtered) return;
    const text = words(picked);
    const result = await view.describe('note:n' + (state.commits.length + 1), 'caption', {
      text, author: { kind: 'human' }, refs: [{ span: [0, picked.region.length], commit: cite }],
    }, 'Save ' + picked.region + ' · ' + period);
    if (!result.ok) warn(result.sentence);
  }
  async function reopen() {
    if (!saved || !(await verify(session, saved.commitId, saved.text)) || state.cursor !== view.getState().cursor) {
      return warn('This finding could not be verified. The map is unchanged.');
    }
    const result = await view.seek(saved.commitId);
    if (!result.ok) warn(result.sentence);
  }

  return <div className="map-finding">
    <div className="map-top">
      <h2>Finding</h2>
      <button disabled={waiting || !picked || !cite || filtered} onClick={() => run(save)}>Save finding</button>
      <button disabled={waiting || !saved} onClick={() => run(reopen)}>Reopen finding</button>
    </div>
    <p data-finding="">{saved ? saved.text : 'Your latest finding stays in this session.'}</p>
    {filtered ? <small>Clear area and bin filters, then pick a region.</small> :
      !picked ? <small>Choose one region with a reported measurement.</small> :
      !cite && !saved && <small>Pick the region again to cite a selection step.</small>}
    {failure && <p role="alert">{failure}</p>}
  </div>;
}
