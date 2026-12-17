import { describe, expect, it } from 'vitest';
import { selectionForView } from 'vizfootprint-ui';
import { chartInputs } from '../web/site/nndss/chartInputs.js';

const first = '2025-01-04';
const second = '2025-01-11';
const third = '2025-01-18';
const areas = new Set(['Ohio', 'Florida']);
const cell = (jurisdiction: string, t: string, cases: number | null, kind = 'state', disease = 'Pertussis') =>
  ({ jurisdiction, t, cases, kind, disease });
const rows = [
  cell('Ohio', third, 2), cell('Ohio', first, 0), cell('Ohio', second, null),
  cell('Florida', first, 4), cell('Florida', second, null), cell('Florida', third, 1),
  cell('Ohio', first, 75, 'region'), cell('Florida', first, 90, 'total'),
  cell('New York City', first, 3), cell('Florida', second, 6, 'state', 'Mumps'),
];

describe('CDC chart suggestions', () => {
  it('folds mapped current-week reports once, excluding missing weeks and keeping zeros', () => {
    expect(chartInputs(rows, areas, selectionForView([], 'map'))).toEqual({
      disease: 'Pertussis', missing: 2,
      series: [{ time: first, value: 4 }, { time: third, value: 3 }],
      categories: [{ category: 'Ohio', value: 2 }, { category: 'Florida', value: 5 }],
    });
  });
  it('applies the map’s own selection and incoming week filter together', () => {
    const selection = selectionForView([
      { viewId: 'map', kind: 'point', field: 'jurisdiction', value: 'Ohio' },
      { viewId: 'weeks', kind: 'interval', field: 't', value: [first, second] },
    ], 'map');
    expect(chartInputs(rows, areas, selection)).toEqual({
      disease: 'Pertussis', missing: 1, series: [{ time: first, value: 0 }],
      categories: [{ category: 'Ohio', value: 0 }],
    });
  });
  it('follows only disease filters reaching the map', () => {
    const pick = { viewId: 'diseases', kind: 'point', field: 'disease', value: 'Mumps' } as const;
    expect(chartInputs(rows, areas, selectionForView([pick], 'map'))).toMatchObject({
      disease: 'Mumps', series: [{ time: second, value: 6 }],
    });
    const disabled = selectionForView([pick], 'map', 'intersect', { default: 'none', views: [], edges: [] });
    expect(chartInputs(rows, areas, disabled)).toEqual(chartInputs(rows, areas, selectionForView([], 'map')));
  });
  it('leaves an all-missing selection empty and refuses duplicate area-weeks', () => {
    const selection = selectionForView([], 'map');
    expect(chartInputs([cell('Ohio', first, null)], areas, selection)).toEqual({
      disease: 'Pertussis', missing: 1, series: [], categories: [],
    });
    expect(chartInputs([...rows, cell('Ohio', first, 1)], areas, selection)).toHaveProperty('error');
  });
});
