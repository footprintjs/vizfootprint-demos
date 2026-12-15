// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { selectionForView } from 'vizfootprint-ui';
import { DEFAULT_DISEASE, NETWORK_NODES, RATE_VIEW, useNndssCells, type NndssDeskData, type NndssMapFrame } from '../web/src/cells.js';
import { QUIET } from './deskStub.js';

const t = '2026-01-03';
const DATA: NndssDeskData = {
  cells: [
    { jurisdiction: 'Ohio', kind: 'state', disease: DEFAULT_DISEASE, t, cases: 3 },
    { jurisdiction: 'Ohio', kind: 'state', disease: 'Mumps', t, cases: 7 },
    { jurisdiction: 'Ohio', kind: 'state', disease: 'Mumps', t: '2026-01-10', cases: null },
    { jurisdiction: 'Guam', kind: 'state', disease: 'Mumps', t, cases: 2 },
  ],
  series: [
    { t, entity: 'East North Central', entity_kind: 'region', metric: DEFAULT_DISEASE, value: 4 },
    { t, entity: 'East North Central', entity_kind: 'region', metric: 'Mumps', value: 8 },
    { t, entity: 'Ohio', entity_kind: 'state', metric: 'Mumps', value: 7 },
  ],
  geo: { type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { name: 'Ohio' }, geometry: { type: 'Polygon', coordinates: [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]] } },
  ] },
  diseases: [DEFAULT_DISEASE, 'Mumps'], weeks: [t, '2026-01-10'], grain: {}, absence: { field: 'report_state', states: [] },
};

type Picks = Parameters<typeof selectionForView>[0];
const network: Picks = [{ viewId: NETWORK_NODES, kind: 'point', field: 'disease', value: 'Mumps' }];

function Charts({ picks, data, map = true }: { picks: Picks; data: NndssDeskData; map?: boolean }) {
  const charts = useNndssCells({
    ...QUIET,
    state: { ...QUIET.state, selections: picks },
    selFor: (id) => selectionForView(picks, id),
  }, data);
  return <>{charts.filter(({ id }) => (id === 'map' && map) || id === 'trend').map((chart) => (
    <section key={chart.id}><h2>{chart.caption}</h2>{chart.render({ width: 420, height: 320 })}</section>
  ))}</>;
}

it('uses the same network pick for captions, visible marks and the committed map frame', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  host.dataset.vzf = 'cockpit-charts';
  const root = createRoot(host);
  const onMapFrame = vi.fn<(frame: NndssMapFrame | null) => void>();
  const draw = (picks: Picks, map = true) => act(() => root.render(<Charts picks={picks} data={{ ...DATA, onMapFrame }} map={map} />));
  const state = () => host.querySelector('[data-region="Ohio"]')?.getAttribute('aria-label');
  const trend = () => host.querySelector('.vzf-line-dot title')?.textContent;
  try {
    draw([]);
    expect(state()).toBe('Ohio · 3 cases');
    expect(trend()).toContain('East North Central');
    draw(network);
    expect([...host.querySelectorAll('h2')].map(h => h.textContent?.split(' —')[0])).toEqual(['Mumps', 'Mumps']);
    expect(state()).toBe('Ohio · 7 cases');
    expect(trend()).toMatch(/East North Central .* 8 \(/);
    expect(onMapFrame).toHaveBeenLastCalledWith({
      position: QUIET.state.cursor, readOnly: QUIET.readOnly, disease: 'Mumps', rows: [{ region: 'Ohio', value: 7 }, { region: 'Guam', value: 2 }], regions: ['Ohio'],
      window: { period: '2026-01-03 – 2026-01-10', filters: [NETWORK_NODES] },
    });
    onMapFrame.mockClear();
    draw(network);
    expect(onMapFrame).not.toHaveBeenCalled();
    draw([...network, { viewId: RATE_VIEW, kind: 'point', field: 'jurisdiction', value: 'Ohio' }]);
    expect(trend()).toMatch(/Ohio .* 7 \(/);
    draw(network, false);
    expect(onMapFrame).toHaveBeenLastCalledWith(null);
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});

it('a second story figure cannot publish or retire the dashboard map frame', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot(document.createElement('div'));
  const onMapFrame = vi.fn();
  try {
    act(() => root.render(<Charts picks={network} data={{ ...DATA, onMapFrame }} />));
    act(() => root.unmount());
    expect(onMapFrame).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
