import { it, expect } from 'vitest';
import { mapWindow } from '../web/src/mapWindow.js';
import type { RenderSelection } from 'vizfootprint-ui';

const row = { jurisdiction: 'Ohio', kind: 'state', disease: 'Pertussis', cases: 5 };
const cells = [
  { ...row, t: '2026-01-03' }, { ...row, t: '2026-01-10', cases: null },
  { ...row, t: '2026-01-24', cases: 2 }, { ...row, t: '2026-01-31', disease: 'Other' },
];
const range = { kind: 'interval' as const, field: 't', value: ['2026-01-03', '2026-01-10'],
  predicate: (r: Record<string, unknown>) => String(r.t) <= '2026-01-10' };
function read(clauses: RenderSelection['clauses']) {
  return mapWindow(cells, row.disease, { clauses, selfClauseId: 'map', resolve: 'intersect' });
}
it('keeps non-reporting weeks and separates disconnected spans', () => {
  expect(read(new Map())).toEqual({ rows: [{ region: 'Ohio', value: 7 }],
    window: { period: '2026-01-03 – 2026-01-10, 2026-01-24', filters: [] } });
});
it('only the brush that actually filters the map changes a saved period', () => {
  expect(read(new Map([['weeks', range]]))).toEqual({ rows: [{ region: 'Ohio', value: 5 }],
    window: { period: '2026-01-03 – 2026-01-10', filters: ['weeks'] } });
  for (const clauses of [new Map([['weeks', { ...range, response: 'highlight' as const }]]),
    new Map([['map', range]])]) expect(read(clauses)).toEqual(read(new Map()));
});
