import { expect, it } from 'vitest';
import type { ChartDescription, DashboardSnapshot } from 'vizfootprint-ui/context';
import { analystScreen } from '../web/site/nndss/framework/rendered.js';
import { areaAddress } from '../web/site/nndss/framework/compare.js';
import { buildNndssSurface } from '../src/nndss/surface.js';
import { SYSTEM } from '../src/nndss/analyst.js';

const area: ChartDescription = {
  viewId: areaAddress, kind: 'custom', marks: 3, selections: [],
  channels: { x: { field: 'cells', scale: 'linear' }, y: { field: 'kind', scale: 'band' } },
  details: { glyph: 'dot', stem: 0 },
};
function full(chart: ChartDescription, omittedCharts = 0): DashboardSnapshot & { kind: 'full' } {
  return { kind: 'full', charts: [chart], omittedCharts, revision: 1, cursor: 's4' };
}

function analystPacket(packet: ReturnType<typeof full>) { return analystScreen().prepare(packet).json; }

it('prioritizes the current committed shape over registered kinds and stale answers', () => {
  expect(SYSTEM).not.toContain('kinds (bar,');
  expect(SYSTEM).toContain('renderedAs');
  const before = full(area);
  const after = full({ ...area, details: { glyph: 'bar', guide: 'Mean' } });
  expect(JSON.parse(analystPacket(before)).charts[0]).toEqual({ ...area, renderedAs: 'horizontal stems ending in dots' });
  expect(JSON.parse(analystPacket(after)).charts[0].renderedAs).toBe('horizontal bars');
  expect(before.charts[0]).not.toHaveProperty('renderedAs');
  const vertical = { ...after.charts[0]!, channels: { x: area.channels.y, y: area.channels.x } };
  expect(JSON.parse(analystPacket(full(vertical))).charts[0].renderedAs).toBe('vertical bars');
});

it('never reconstructs an appearance from a partial, hidden, unbound or unrelated chart', () => {
  for (const patch of [
    { details: undefined }, { details: { glyph: 'triangle' } }, { marks: 0 }, { unavailable: 'pending' },
    { channels: {} }, { partial: true }, { viewId: 'other' }, { kind: 'bar' },
  ] as const) {
    const packet = full({ ...area, ...patch });
    expect(analystPacket(packet)).toBe(JSON.stringify(packet));
  }
  const partial = full(area, 1);
  expect(analystPacket(partial)).toBe(JSON.stringify(partial));
  const dots = full({ ...area, details: { glyph: 'dot' } });
  expect(JSON.parse(analystPacket(dots)).charts[0].renderedAs).toBe('dots');
});

it('separates an empty proposal list from a visible chart on a read-only turn', async () => {
  const { port } = buildNndssSurface();
  const overview = await port.call('viz.whats_here');
  expect(overview).toMatchObject({
    ok: true, charts: [],
    views: expect.arrayContaining([expect.objectContaining({ viewId: 'kinds' })]),
  });
  expect(JSON.parse(analystPacket(full(area))).charts[0].renderedAs).toBe('horizontal stems ending in dots');
  expect(SYSTEM).toContain('whats_here.charts lists proposed charts only');
  expect(SYSTEM).toContain('Otherwise call whats_here first');
});

it('compares only delivered pictures in this chat and clears the comparison on reset or loss', () => {
  const screen = analystScreen();
  const before = full(area);
  const after = { ...full({ ...area, details: { glyph: 'bar' } }), cursor: 's5' };
  screen.prepare(before).accept();
  const next = screen.prepare(after);
  expect(JSON.parse(next.json).charts[0].changedSincePreviousQuestion).toEqual(['dashboard position', 'mark shape']);
  next.accept();
  expect(screen.prepare(after).json).toBe(analystPacket(after));
  // Neither an undelivered picture nor a clipped frame can carry a prior comparison.
  expect(screen.prepare(before).json).toBe(analystPacket(before));
  screen.prepare(before).accept();
  screen.prepare(full(area, 1)).accept();
  expect(screen.prepare(after).json).toBe(analystPacket(after));
  const pending = screen.prepare(before);
  screen.reset();
  pending.accept();
  expect(screen.prepare(after).json).toBe(analystPacket(after));
});

it('binds a displayed map readout only to its complete current chart and retains the budget fallback', () => {
  const screen = analystScreen();
  const map: ChartDescription = { viewId: 'map', kind: 'map', channels: {}, selections: [], marks: 51 };
  const readout = { cursor: 's4', summary: 'Map at turn start · measured' };
  const packet = { ...full(area), charts: [map, area] };
  const current = screen.prepare(packet, readout);
  expect(current.includesMap).toBe(true);
  expect(JSON.parse(current.json).charts[0].displayed).toBe(readout.summary);
  for (const other of [
    { ...packet, cursor: 's5' }, { ...packet, omittedCharts: 1 }, full(area),
    { ...packet, charts: [{ ...map, partial: true as const }, area] },
    { ...packet, charts: [{ ...map, marks: 0 }, area] },
    { ...packet, charts: [{ ...map, unavailable: 'gone' }, area] },
  ]) {
    const frame = screen.prepare(other, readout);
    expect(frame.includesMap).toBe(false);
    expect(frame.json).not.toContain(readout.summary);
  }
  expect(screen.prepare(packet, { ...readout, summary: 'é'.repeat(4100) }).includesMap).toBe(false);
});

it('describes the current diamond and guide without adding a measurement or a history step', () => {
  const screen = analystScreen();
  screen.prepare(full(area)).accept();
  const details = { glyph: 'diamond', stem: 0, guide: 'Median', target: 11610 };
  const turn = screen.prepare(full({ ...area, details }));
  const chart = JSON.parse(turn.json).charts[0];
  expect(chart).toMatchObject({ marks: 3, details, renderedAs: 'horizontal stems ending in diamonds',
    changedSincePreviousQuestion: ['mark shape'] });
  turn.accept();
  expect(JSON.parse(screen.prepare(full(area)).json).charts[0].changedSincePreviousQuestion).toEqual(['mark shape']);
});
