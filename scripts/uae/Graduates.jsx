import { histogramMarks, useViewInteractions, VizBar, VizHistogram } from 'vizfootprint-ui';
import { graduateSource, graduates, years } from 'uae-data/graduates.mjs';
import { DataTime } from 'vizfootprint-ui/compose';
import { useChartDescription } from 'vizfootprint-ui/context';
import ChartIntent from '../../web/site/intent/ChartIntent.tsx';
import { ContextChange } from './ContextChange.jsx';
import { fmt, History, Measured, useNotice } from './controls.jsx';

const annual = years.map(year => ({ category: String(year), count: graduates(year).total }));

export function Graduates({ model: { view, rows, links, context } }) {
  const { state, message, run } = useNotice(view);
  const time = useViewInteractions(view, 'period');
  const bins = useViewInteractions(view, 'groups');
  const fields = useViewInteractions(view, 'details');
  const { marks } = histogramMarks({
    rows, encodings: { x: 'total' }, buckets: 4, selection: bins.selection,
  });
  const visible = rows.filter(fields.keep).sort((a, b) => b.total - a.total);
  const year = time.own.value;
  // Hold this group of fields constant across the five graduating classes.
  const shown = new Set(visible.map(row => row.title));
  const series = shown.size ? years.map(period => ({
    time: period + '-01-01',
    value: rows.filter(row => row.year === period && shown.has(row.title)).reduce((sum, row) => sum + row.total, 0),
  })) : [];
  useChartDescription(() => ({
    viewId: 'details', kind: 'table', title: 'Fields of study', marks: visible.length,
    channels: { field: { field: 'title', domain: visible.map(row => row.title) }, graduates: { field: 'total' } },
    selection: fields.selection, details: { year },
  }));
  const select = next => run(() => time.select('year', next));
  function selectBar({ rawValue, encoding }) {
    if (rawValue === null) return;
    if (encoding.kind === 'point' && years.includes(Number(rawValue))) return select(Number(rawValue));
    return run(() => ({ ok: false, sentence: 'Choose one graduation year at a time.' }));
  }

  return <section className="card" id="graduates" aria-labelledby="graduates-title">
    <p className="eyebrow">02 / National outcomes · 2020–2024</p>
    <h2 id="graduates-title">Which fields produce the most graduates?</h2>
    <p>These totals cover the whole UAE. The national series has no emirate breakdown,
      so the map selection leaves this comparison unchanged.</p>
    <div className="columns">
      <div className="figure">
        <h3>Graduates across all fields</h3>
        <Measured>{width => <VizBar width={width} height={165} data={annual} field="year"
          selected={String(year)} onEmit={selectBar} viewId="annual" />}</Measured>
        <DataTime label="Graduation year" periods={years} value={year} revision={state.cursor}
          onCommit={select} />
        <h3>Fields by number of graduates</h3>
        <Measured>{width => <VizHistogram field="total" viewId="groups" label="Graduates" countLabel="fields"
          data={marks} width={width} height={190} selection={bins.selection}
          onEmit={event => run(() => bins.onEmit(event))}
          recordRef={bin => links.bindGroup('groups', bin.x0, {
            target: 'details', members: bin.rowIds, count: bin.count,
          })} />}</Measured>
        <p className="hint">Hover or focus a range to preview its fields. Click or press Enter to filter the list.</p>
      </div>
      <div className="detail">
        <div className="bar">
          <output className="stat" aria-live="polite">{fmt(graduates(year).total)} in {year}</output>
          <button disabled={!bins.own?.value} onClick={() => run(() => bins.clear())}>Clear range</button>
        </div>
        <p className="hint">National total · {visible.length} {visible.length === 1 ? 'field' : 'fields'} shown</p>
        <ul className="rows" aria-label="Fields of study">
          {visible.map(row => <li key={row.id} ref={links.bind('details', row.id)}>
            <span>{row.title}</span><b>{fmt(row.total)}</b>
          </li>)}
        </ul>
        {!visible.length && <p role="status">No fields in this range for {year}.</p>}
        <History name="Graduates" state={state} run={run} view={view} />
        {message}
      </div>
    </div>
    <ChartIntent title="UAE graduates · 2020–2024" period="year" revision={state.cursor}
      measure="Graduates" categoryLabel="Fields of study" series={series}
      categories={visible.map(row => ({ category: row.title, value: row.total }))}
      note={`Compare and Distribution use the ${visible.length} ${visible.length === 1 ? 'field' : 'fields'} shown for ${year}. Trend follows the same selection across all five years.`} />
    <small>New higher education graduates from <a href={graduateSource}>UAE.Stat</a> · Annual national counts</small>
    <ContextChange context={context} />
  </section>;
}
