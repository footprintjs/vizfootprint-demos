import { useLayoutEffect, useRef, useState } from 'react';
import { useViewInteractions, type GeoFeatureCollection } from 'vizfootprint-ui';
import { GeoMap, type GeoFrame, type SpatialRequest } from 'vizfootprint-ui/geo';
import { usePeriod, type MapSession } from './session.js';

interface Props {
  session: MapSession;
  geo: GeoFeatureCollection;
  kept: ReadonlySet<string>;
  picked: ReadonlySet<string>;
  dots: boolean;
  apply: (request: SpatialRequest) => void;
}

export function AreaMap({ geo, session, kept, picked, dots, apply }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = stage.current!;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const { view, disease, observations } = session;
  const { data, period } = usePeriod(session);
  const map = useViewInteractions(view, 'Map');
  function markers(frame: GeoFrame) {
    return data.layer.records.map(({ key, geometry }) => {
      const [cx, cy] = frame.project(geometry.coordinates);
      return <circle key={key} data-anchor={key} cx={cx} cy={cy} pointerEvents="none"
        r={picked.has(key) ? 5 : width < 430 ? 2.1 : 3.4} stroke="white" strokeWidth={width < 430 ? 0.9 : 1.5}
        fill={picked.has(key) ? '#db4d14' : '#14263a'} opacity={kept.has(key) ? 1 : 0.16} />;
    });
  }
  return <div ref={stage} className="map-stage">
    {width > 0 && <GeoMap view={view} viewId="Map" geo={geo} coordinates="planar"
      ariaLabel={disease + ' cases by reporting area · ' + period} data={observations.filter(map.keep)} sourceRevision={data.revision}
      regionField="region" valueKind="metric" valueLabel="cases" width={width}
      height={Math.round(52 + (width - 24) * 415 / 756)}
      layers={dots ? markers : undefined}
      brush={dots ? { layers: [data.layer.id], predicate: 'intersects', onApply: apply } : undefined} />}
  </div>;
}
