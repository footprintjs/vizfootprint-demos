import { histogramMarks, useViewInteractions, VizHistogram, type DescribeOutcome } from 'vizfootprint-ui';
import { usePeriod, type MapSession } from './session.js';

export function Groups({ session, tell }: { session: MapSession; tell: (result: DescribeOutcome) => void }) {
  const { links, observations, view } = session;
  const { period } = usePeriod(session);
  const bins = useViewInteractions(view, 'distribution');
  const { marks, undrawn } = histogramMarks({
    rows: observations.filter(r => r.period === period), encodings: { x: 'value' }, buckets: 5, selection: bins.selection,
  });

  return <section data-groups="">
    <h3>Areas by case count</h3>
    <VizHistogram viewId="distribution" field="value" label="Reported cases" countLabel="areas"
      width={340} height={185} data={marks} undrawn={undrawn} selection={bins.selection}
      onEmit={emission => bins.onEmit(emission).then(tell)}
      recordRef={bin => links.bindGroup('distribution', bin.x0, {
        target: 'Comparison', members: bin.rowIds, count: bin.count,
      })} />
  </section>;
}
