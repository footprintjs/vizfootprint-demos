import { useState } from 'react';
import { useSessionView, useViewInteractions, VizBar } from 'vizfootprint-ui';
import { DataTime } from 'vizfootprint-ui/compose';
import { Finding } from './Finding.js';
import { allWeeks } from './periods.js';
import { usePeriod, type MapSession } from './session.js';

export function PeriodControls({ session, replay }: { session: MapSession; replay: boolean }) {
  const { years } = session.series;
  const { interaction, period } = usePeriod(session);
  const state = useSessionView(session.view);
  const total = useViewInteractions(session.view, 'annual');
  const [failure, warn] = useState('');
  const [waiting, busy] = useState(false);
  async function apply(next: string) {
    busy(true);
    try {
      const result = await interaction.select('period', next, 'Reporting period · ' + next);
      warn(result.ok ? '' : result.sentence);
    } finally { busy(false); }
  }

  return <section className="map-panel map-period">
    <div>
      <DataTime label="Reporting period" periods={[allWeeks, ...years.map(y => y.period)]}
        value={period} revision={state.cursor ?? undefined} disabled={waiting} onCommit={apply} />
      <p className="map-note">Week-ending year · {years.map(y => y.period + ' (' + y.weeks + ' weeks)').join(' · ')}</p>
      {failure && <p role="alert">{failure}</p>}
    </div>
    {replay ? <Finding session={session} /> :
      <div data-annual="">
        <h2>Cases across all reporting areas</h2>
        <VizBar viewId="annual" field="period" height={155} width={360} selection={total.selection}
          data={years.filter(y => y.summary.rows.length > 0).map(y => ({ category: y.period, count: y.summary.total }))} />
        <p className="map-note">Partial years cover fewer weeks. Totals include measured weeks only.</p>
      </div>}
  </section>;
}
