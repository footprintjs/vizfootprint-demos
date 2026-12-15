import { useEffect, useState } from 'react';
import type { GeoFeatureCollection } from 'vizfootprint-ui';
import { loadGeoOverHttp, loadWeeklyOverHttp } from '../../../../src/nndss/http.js';
import { Broken, Reading, sentenceOf, siteBase, type BootState } from '../../boot.js';
import { MapLab, type MapSource } from './MapLab.js';
import { preparePeriods } from './periods.js';

async function openSource(): Promise<MapSource> {
  const base = siteBase();
  const [tables, boundaries] = await Promise.all([loadWeeklyOverHttp(base), loadGeoOverHttp(base)]);
  const geo = boundaries as unknown as GeoFeatureCollection;
  return {
    geo, diseases: tables.diseases, weeks: tables.weeks,
    load: disease => preparePeriods(geo, tables.cells, disease),
  };
}

export default function MapExamples() {
  const [state, set] = useState<BootState<MapSource>>({ status: 'reading' });
  useEffect(() => {
    let live = true;
    // Skip a discarded development mount before fetching the snapshot.
    void Promise.resolve().then(async () => {
      if (!live) return;
      const value = await openSource();
      if (live) set({ status: 'ready', value });
    }).catch(error => { if (live) set({ status: 'broken', sentence: sentenceOf(error) }); });
    return () => { live = false; };
  }, []);
  if (state.status === 'reading') return <Reading what="CDC weekly counts and map boundaries" />;
  if (state.status === 'broken') return <Broken sentence={state.sentence} />;
  return <MapLab source={state.value} />;
}
