import { ranking } from './ranking.js';
import type { ChartRecommendation } from 'vizfootprint/dashboard-charts';
import { ChartFrame, histogramMarks, VizBar, VizHistogram, VizLine, VizScatter } from 'vizfootprint-ui';
import { DashboardContextProvider } from 'vizfootprint-ui/context';
import type { Inputs } from './ChartIntent.js';

type Choice = Extract<ChartRecommendation, { ok: true }>;
const names: Record<string, string> = { line: 'Line chart', scatter: 'Scatter plot', bar: 'Bar chart', histogram: 'Histogram' };
const year = (date: string) => date.slice(0, 4);

export function Preview({ data, choice }: { data: Inputs; choice: Choice }) {
  const { chartKind, channels: { x, y }, source, reason } = choice;
  const { series, categories, measure, categoryLabel, period } = data;
  const weekly = period === 'week';
  const trend = x === 'time';
  const stamp = weekly ? (date: string) => date : year;
  const heading = trend ? weekly ? 'Week ending' : 'Year' : categoryLabel;
  const { sorted, bars } = ranking(categories);
  const capped = chartKind === 'bar' && bars.length < sorted.length;
  const cutoff = bars.at(-1)?.value;
  const tiedBelow = capped ? sorted.slice(bars.length).filter(row => row.value === cutoff).length : 0;
  const subject = chartKind === 'histogram' ? categoryLabel + ' by ' + measure.toLowerCase()
    : measure + ' by ' + heading.toLowerCase() + (capped ? ' (top ' + bars.length + ')' : '');
  const rows = trend ? series.map(({ time, value }) => ({ category: stamp(time), value })) : sorted;
  const first = series[0]?.time ?? '';
  // Scatter has a numeric x axis. Keep calendar gaps, including weeks with no report.
  const position = (time: string) => weekly ? (Date.parse(time) - Date.parse(first)) / 604800000 : Number(year(time));
  const points = series.map(({ time, value }) => ({ id: time, x: position(time), y: value }));
  let run = 0;
  const line = points.map(({ id, x, y }, index) => {
    if (index && points[index - 1]!.x + 1 !== x) run++;
    return { date: id, value: y, series: String(run) };
  });

  return <div className="intent-preview" data-chart={chartKind} data-source={source}>
    <div role="status">
      <strong>{names[chartKind]}</strong> · {source === 'consumer' ? 'App preference' : 'Automatic'}
      <p>{reason}</p>
      {chartKind === 'bar' && <p>The demo prepares the totals, ranks them and limits large comparisons to eight bars.</p>}
      {capped && <p>Top {bars.length} of {sorted.length} {categoryLabel.toLowerCase()} by {measure.toLowerCase()}. All values are listed below.</p>}
      {tiedBelow > 0 && <p>{tiedBelow} more {tiedBelow === 1 ? 'entry ties' : 'entries tie'} the last bar at {cutoff?.toLocaleString('en-US')}. See View values for the full tie.</p>}
      {trend && run > 0 && <p>Gaps mark periods without reported values.</p>}
    </div>
    <DashboardContextProvider context={null}>
      <div role="img" aria-label={names[chartKind] + ' · ' + subject}>
        {/* This is a static picture. Give all ten bars room before scaling it to a phone. */}
        <ChartFrame thumbnail={{ width: chartKind === 'bar' ? 300 : 0 }}>{size => {
          if (chartKind === 'line' && x === 'time' && y === 'value') return <VizLine {...size}
            dateField={x} valueField={y} xLabel={heading} yLabel={measure} data={line}
            legend={false} colorOf={() => 'var(--vzf-brand)'} formatDate={weekly ? undefined : year} />;
          if (chartKind === 'scatter' && x === 'time' && y === 'value') return <VizScatter {...size}
            xField={x} yField={y} xLabel={weekly ? 'Weeks since ' + first : heading} yLabel={measure} data={points} />;
          if (chartKind === 'bar' && x === 'category' && y === 'value') return <VizBar {...size}
            field={x} label={heading} measure={{ field: y, label: measure }}
            data={bars.map(row => ({ category: row[x], count: row[y] }))} />;
          if (chartKind === 'histogram' && x === 'value') return <VizHistogram {...size}
            field={x} label={measure} countLabel={categoryLabel.toLowerCase()}
            data={histogramMarks({ rows: categories, encodings: { x }, buckets: Math.ceil(Math.sqrt(categories.length)) }).marks} />;
          return <p>These fields need a different chart.</p>;
        }}</ChartFrame>
      </div>
    </DashboardContextProvider>
    <details>
      <summary>View values ({rows.length})</summary>
      <table>
        <thead><tr><th scope="col">{heading}</th><th scope="col">{measure}</th></tr></thead>
        <tbody>{rows.map(({ category, value }) => <tr key={category}>
          <th scope="row">{category}</th><td>{value.toLocaleString('en-US')}</td>
        </tr>)}</tbody>
      </table>
    </details>
  </div>;
}
