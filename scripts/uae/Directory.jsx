import { useState } from 'react';
import { selfSelectedSet, useViewInteractions } from 'vizfootprint-ui';
import { useChartDescription } from 'vizfootprint-ui/context';
import { ContextChange } from './ContextChange.jsx';
import { GeoMap, executeSpatialFilter, spatialKeySelection } from 'vizfootprint-ui/geo';
import { geo, source } from 'uae-data/geo/boundaries.mjs';
import { mapSource } from 'uae-data/geo/institutions.mjs';
import { fmt, History, Measured, useNotice } from './controls.jsx';

function referenceDots(frame, layer) {
  return layer.records.map(({ key, geometry }) => {
    const [cx, cy] = frame.project(geometry.coordinates);
    return <circle key={key} data-label={key} cx={cx} cy={cy} r={3.5}
      fill="#ffbc42" stroke="#352807" strokeWidth={1.2} pointerEvents="none" />;
  });
}

export function Directory({ model: { counts, layer, view, context, dataVersion } }) {
  const { state, message, run } = useNotice(view);
  const [dots, show] = useState(true);
  const area = useViewInteractions(view, 'regions');
  const chosen = new Set(selfSelectedSet(area.selection).values);
  const sorted = counts.data.slice().sort((a, b) => b.value - a.value || a.region.localeCompare(b.region, 'en'));
  const shown = sorted.filter(row => !chosen.size || chosen.has(row.region));
  const count = shown.reduce((sum, row) => sum + row.value, 0);
  useChartDescription(() => ({
    viewId: 'listings', kind: 'table', title: 'Selected emirates', marks: shown.length,
    channels: { region: { field: 'region', domain: shown.map(row => row.region) }, listings: { field: 'value' } },
    details: { listings: count },
  }));

  async function apply(request) {
    const { result } = await executeSpatialFilter(request, {
      stats: { rowCountEstimate: layer.records.length },
      adapters: { memory: { filter: input => spatialKeySelection(input, layer) } },
    });
    // Keep receipts in the session. A new selection or camera invalidates this request.
    if (view.getState() !== state) return;
    if (!result.ok) return { ok: false, sentence: result.reason === 'no-matches'
      ? 'No reference dots were inside that area. The previous selection remains.'
      : 'This area cannot be checked. The previous selection remains.' };
    return area.onEmit(result.emission, 'Choose emirates by reference point');
  }

  return <section className="card" id="directory" aria-labelledby="map-title">
    <p className="eyebrow">01 / Directory · October 2026</p>
    <h2 id="map-title">Where are institutions listed?</h2>
    <p>Of {fmt(counts.total)} Ministry listings, {fmt(counts.total - counts.unlocated)} name an emirate.
      The other {counts.unlocated} stay off the map.</p>
    <div className="columns">
      <div className="figure">
        <div className="bar">
          <h3>Listings by emirate</h3>
          <button aria-pressed={dots} onClick={() => show(!dots)}>{dots ? 'Hide dots' : 'Show dots'}</button>
        </div>
        <Measured>{width => <GeoMap view={view} viewId="regions" geo={geo} regionField="region"
          data={counts.data} valueLabel="listings" sourceRevision={dataVersion}
          ariaLabel={dots ? 'Institutions by emirate with reference dots' : 'Institutions by emirate'}
          width={width} height={Math.round(width * 0.58 + 66)}
          brush={dots ? { layers: [layer.id], predicate: 'intersects', onApply: q => run(() => apply(q)) } : undefined}
          layers={dots ? frame => referenceDots(frame, layer) : undefined} />}</Measured>
        <p className="hint">{dots
          ? 'Each dot represents an emirate. Campus coordinates are unavailable. Draw around dots or enter coordinates, then choose Apply filter.'
          : 'Show reference dots to filter by area. The current selection stays in place.'}</p>
      </div>
      <div className="detail">
        <div className="bar">
          <output className="stat" aria-live="polite">{fmt(count)} {count === 1 ? 'listing' : 'listings'}</output>
          <button disabled={!chosen.size} onClick={() => run(() => area.clear())}>Clear selection</button>
        </div>
        <p className="hint">Press Enter on a region, then Shift+Enter on another to compare them.</p>
        <ul aria-label="Selected emirates" className="rows">
          {shown.map(row => <li key={row.region}><span>{row.region}</span><b>{fmt(row.value)}</b></li>)}
        </ul>
        <History name="Map" view={view} state={state} run={run} />
        {message}
      </div>
    </div>
    <small>Listings from the <a href={mapSource}>Ministry directory</a> · Boundaries from <a href={source}>Natural Earth</a></small>
    <ContextChange context={context} />
  </section>;
}
