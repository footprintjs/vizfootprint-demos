import { buildDashboard } from 'vizfootprint/def';
import { createSessionView, sessionSource } from 'vizfootprint-ui';
import { createDashboardContext } from 'vizfootprint-ui/context';
import type { PreparedMap } from './prepare.js';

export type MapSession = Awaited<ReturnType<typeof openMap>>;

export async function openMap(data: PreparedMap, disease: string) {
  const dashboard = buildDashboard({
    meta: { title: disease }, data: { areas: { rows: data.rows, key: 'region' } }, defaultTable: 'areas',
    actors: { Map: { actor: 'user' }, area: { actor: 'user' }, Comparison: { actor: 'user' } },
    linkDefault: 'none',
    links: [
      { source: 'area', kind: 'match', target: 'Comparison', response: 'filter' },
      { source: 'Map', kind: 'match', target: 'Comparison', response: 'highlight' },
    ],
  });
  const view = createSessionView(sessionSource(dashboard.createSession()), { as: 'user' });
  const context = createDashboardContext({ includeHover: false });
  function close() {
    view.dispose();
    void dashboard.close();
  }
  try {
    await view.refresh();
    const outcome = await view.setLayoutNote({ scope: 'layers', prop: 'dots', value: 'on', words: 'All reporting areas' });
    if (!outcome.ok) throw Error(outcome.sentence);
    return { data, disease, view, context, close };
  } catch (error) {
    close();
    throw error;
  }
}
