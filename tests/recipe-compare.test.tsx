// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { layerAddress } from 'vizfootprint/def';
import { createDashboardContext, DashboardContextProvider } from 'vizfootprint-ui/context';
import { createVizDashboardAssistant } from 'vizfootprint-ui/pointer';
import { colors, type Month } from '../web/site/recipes/contract.js';
import Compare from '../web/site/recipes/compare/index.js';

const rows: Month[] = ['Jan', 'Feb', 'Mar'].map((label, i) => ({
  id: 'month-' + i, label, actual: [110, 120, 130][i]!, prior: [100, 110, 90][i]!, goal: 500,
}));
const host = document.createElement('div');
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const dots = (field: string) => [...host.querySelectorAll<SVGCircleElement>(`[data-layer="${field}"] .vzf-line-dot`)];
function setup() {
  const context = createDashboardContext();
  const charts = ['actual', 'prior'].map(field => ({
    viewId: layerAddress('sales', field), title: field, field: 'label', unit: 'USD thousands',
  }));
  let focus: { viewId: string; label: string; rowCount: number } | null = null;
  const agent = createVizDashboardAssistant(context, {
    charts, revision: () => 'sales', frames: ['sales'], pairedPoints: true, linkFocus: true, focus: () => focus,
  });
  const onSelect = vi.fn();
  function draw(data: readonly Month[] = rows, selected: string | null = null, width = 520) {
    const row = data.find(d => d.id === selected);
    focus = row ? { viewId: charts[0]!.viewId, label: row.label, rowCount: 1 } : null;
    act(() => root.render(<DashboardContextProvider context={context}>
      <Compare rows={data} width={width} height={280} selected={selected} onSelect={onSelect} screen={agent.marks}/>
    </DashboardContextProvider>));
  }
  const chart = (field: string) => context.read().charts.find(c => c.viewId === layerAddress('sales', field))!;
  return { agent, chart, draw, onSelect };
}

it.each([256, 680])('aligns the two years on one guide at %d px', width => {
  const { agent, draw, chart } = setup();
  draw(rows, null, width);
  expect(host.querySelectorAll('.vzf-frame-guide')).toHaveLength(1);
  const current = dots('actual'), prior = dots('prior');
  expect(current).toHaveLength(3);
  expect(prior).toHaveLength(3);
  expect(current.map(p => p.getAttribute('cx'))).toEqual(prior.map(p => p.getAttribute('cx')));
  expect(current[0]!.getAttribute('cy')).toEqual(prior[1]!.getAttribute('cy'));
  expect(current[0]!.getAttribute('fill')).toBe(colors.actual);
  expect(prior[0]!.getAttribute('fill')).toBe(colors.prior);
  for (const field of ['actual', 'prior']) {
    expect(chart(field)).toMatchObject({ kind: 'line', marks: 3, channels: {
      x: { field: 'label', domain: ['Jan', 'Feb', 'Mar'] },
      y: { field, unit: 'USD thousands', domain: chart('actual').channels.y?.domain },
    } });
  }
  agent.dispose();
});

it('keeps separate mark addresses, shares a selected month and invalidates a changed prior measurement', async () => {
  // jsdom has no layout. The real chart supplies every reading and the browser suite checks positions.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(2, 2, 20, 20));
  const { agent, draw } = setup();
  draw(rows, 'month-1');
  const first = await agent.prepareWithMeasurements();
  const measured = first.measurements;
  if (!measured.ok || measured.kind !== 'full') throw Error('Expected measured lines');
  expect(measured.marks).toHaveLength(6);
  expect(measured.marks.filter(m => m.label === 'Feb')).toMatchObject([
    { measure: 120, outline: 'selected' }, { measure: 110, outline: 'selected' },
  ]);
  expect(new Set(measured.marks.map(m => m.mark)).size).toBe(6);
  const february = measured.marks.find(mark => mark.measure === 120)!;
  expect(first.packet.focus?.selection).toMatchObject({ label: 'Feb', mark: february.mark, chart: february.chart });
  first.acknowledge();
  draw(rows.map(row => row.label === 'Feb' ? { ...row, prior: 111 } : row), 'month-1');
  expect(first.current()).toBe(false);
  const after = await agent.prepareWithMeasurements(true);
  expect(after.measurements).toMatchObject({ kind: 'delta', changes: [{ label: 'Feb', measure: 111 }] });
  agent.dispose();
});

it('leaves a gap at a missing value and measures zero on the other line', () => {
  const { agent, draw, chart } = setup();
  draw(rows.map(r => r.label === 'Feb' ? { ...r, actual: null, prior: 0 } : r));
  expect(chart('actual')).toMatchObject({ marks: 2, omitted: 1 });
  // The two isolated observations stay at Jan and Mar. Neither touches the missing month.
  const prior = dots('prior');
  expect(dots('actual').map(dot => dot.getAttribute('cx'))).toEqual([
    prior[0]!.getAttribute('cx'), prior[2]!.getAttribute('cx'),
  ]);
  expect(host.querySelectorAll('[data-layer="actual"] .vzf-line-path')).toHaveLength(0);
  expect(host.querySelector('[data-layer="prior"] .vzf-line-path')?.getAttribute('d')?.match(/[ML]/g))
    .toEqual(['M', 'L', 'L']);
  expect(chart('prior')).toMatchObject({ marks: 3, omitted: 0 });
  expect(dots('prior')[1]!.textContent).toContain(' 0 (1 row)');
  agent.dispose();
});

it('previews both dots together and commits just one month from either layer', () => {
  const { agent, draw, onSelect } = setup();
  draw();
  function gesture(dot: SVGCircleElement, ...events: string[]) {
    const clientX = Number(dot.getAttribute('cx'));
    for (const name of events) act(() => {
      dot.dispatchEvent(new PointerEvent(name, { clientX, pointerType: 'mouse', bubbles: true }));
    });
  }
  gesture(dots('prior')[1]!, 'pointerover');
  expect(host.querySelectorAll('.vzf-line-dot.vzf-hovered')).toHaveLength(2);
  expect(onSelect).not.toHaveBeenCalled();
  gesture(dots('prior')[1]!, 'pointerout', 'pointerdown', 'pointerup');
  expect(onSelect.mock.calls).toEqual([['month-1']]);
  draw(rows, 'month-1');
  expect(host.querySelectorAll('.vzf-line-dot.vzf-selected')).toHaveLength(2);
  gesture(dots('actual')[1]!, 'pointerdown', 'pointerup');
  expect(onSelect.mock.calls).toEqual([['month-1'], [null]]);
  agent.dispose();
});

it('accepts a one-month brush and leaves an existing choice untouched on a wider range', () => {
  const { agent, draw, onSelect } = setup();
  draw(rows, 'month-0');
  const points = dots('actual');
  const x = (i: number) => Number(points[i]!.getAttribute('cx'));
  function brush(from: number, to: number) {
    act(() => {
      points[1]!.dispatchEvent(new PointerEvent('pointerdown', { clientX: from, bubbles: true }));
      points[1]!.dispatchEvent(new PointerEvent('pointerup', { clientX: to, bubbles: true }));
    });
  }
  brush(x(0) - 5, x(1) + 5);
  expect(onSelect).not.toHaveBeenCalled();
  expect(host.querySelector('[role=status]')?.textContent).toContain('one month');
  expect(host.querySelectorAll('.vzf-line-dot.vzf-selected')).toHaveLength(2);
  brush(x(1) - 5, x(1) + 5);
  expect(onSelect.mock.calls).toEqual([['month-1']]);
  expect(host.querySelector('[role=status]')).toBeNull();
  agent.dispose();
});
