import { buildDashboard } from 'vizfootprint/def';
import { createSessionView, pointEmission, sessionSource, useViewInteractions } from 'vizfootprint-ui';
import { createDashboardContext } from 'vizfootprint-ui/context';
import { createRecordLinks } from 'vizfootprint-ui/compose';
import { allWeeks, observationTable, type MapSeries } from './periods.js';

export type MapSession = Awaited<ReturnType<typeof openMap>>;

export async function openMap(series: MapSeries, disease: string) {
  const observations = observationTable(series);
  const dashboard = buildDashboard({
    meta: { title: disease }, data: { areas: { rows: observations, key: 'id' } }, defaultTable: 'areas',
    actors: {
      Map: { actor: 'user' }, area: { actor: 'user' }, Comparison: { actor: 'user' },
      period: { actor: 'user' }, distribution: { actor: 'user' }, annual: { actor: 'user' },
    },
    linkDefault: 'none',
    links: [
      { source: 'period', kind: 'point', target: 'Map', response: 'filter' },
      { source: 'period', kind: 'point', target: 'Comparison', response: 'filter' },
      { source: 'period', kind: 'point', target: 'distribution', response: 'filter' },
      { source: 'area', kind: 'match', target: 'distribution', response: 'filter' },
      { source: 'area', kind: 'match', target: 'Comparison', response: 'filter' },
      { source: 'distribution', kind: 'interval', target: 'Comparison', response: 'filter' },
      { source: 'Map', kind: 'match', target: 'Comparison', response: 'highlight' },
    ],
  });
  const record = dashboard.createSession({ recordNoteGroups: true });
  const view = createSessionView(sessionSource(record), { as: 'user' });
  const context = createDashboardContext({ includeHover: false });
  const links = createRecordLinks();
  function close() {
    links.dispose();
    view.dispose();
    void dashboard.close();
  }
  try {
    await view.refresh();
    const outcome = await view.emit('period', pointEmission('period', allWeeks), 'All reporting weeks');
    if (!outcome.ok) throw Error(outcome.sentence);
    return { series, observations, disease, record, view, context, links, close };
  } catch (error) {
    close();
    throw error;
  }
}

/** Derive the rendered time from the actual session, so replay restores both charts. */
export function usePeriod({ view, series }: MapSession) {
  const interaction = useViewInteractions(view, 'period');
  const period = String(interaction.own?.value);
  const data = period === allWeeks ? series.overall : series.years.find(y => y.period === period)?.summary;
  if (!data) throw new Error('This reporting period is unavailable.');
  return { data, period, interaction };
}
