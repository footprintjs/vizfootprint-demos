// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { layerAddress } from 'vizfootprint/def';
import { createDashboardContext, DashboardContextProvider } from 'vizfootprint-ui/context';
import { createVizDashboardAssistant } from 'vizfootprint-ui/pointer';
import { colors, type Month } from '../web/site/recipes/contract.js';
import Variance from '../web/site/recipes/variance/index.js';

const viewId = layerAddress('sales', 'variance');
const rows: Month[] = [80, 100, 108].map((actual, i) => ({
  id: 'm' + i, label: ['Jan', 'Feb', 'Mar'][i]!, actual, goal: 100, prior: 50,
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

function setup() {
  const context = createDashboardContext();
  const agent = createVizDashboardAssistant(context, {
    charts: [{ viewId, title: 'Sales variance', unit: 'USD thousands', field: 'variance' }],
    revision: () => 'sales', scope: () => 'demo',
  });
  const onSelect = vi.fn();
  function draw(data: readonly Month[], selected: string | null = null) {
    act(() => root.render(<DashboardContextProvider context={context}>
      <Variance rows={data} width={420} height={300} selected={selected} onSelect={onSelect} screen={agent.marks}/>
    </DashboardContextProvider>));
    return [...host.querySelectorAll<SVGGElement>('g[role=button]')];
  }
  return { context, agent, draw, onSelect };
}

it('centres the zero guide and measures one signed endpoint per month', async () => {
  // jsdom needs non-empty rectangles for the public screen reader. Chromium checks placement.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(2, 2, 20, 20));
  const { context, agent, draw } = setup();
  const buttons = draw(rows, 'm1');
  expect(context.read().charts).toMatchObject([{
    viewId, marks: 3, omitted: 0, actions: ['select'], channels: { x: { domain: [-20, 20] } },
    details: { selected: 'Feb', target: 0, stem: 0 },
  }]);
  const zero = Number(host.querySelector('svg > line')!.getAttribute('x1'));
  const ends = buttons.map(b => Number(b.querySelector('line')!.getAttribute('x2')));
  expect(ends[0]).toBeLessThan(zero);
  expect(ends[1]).toBe(zero);
  expect(ends[2]).toBeGreaterThan(zero);
  const fills = buttons.map(b => b.querySelector('path')!.getAttribute('fill'));
  expect(fills[0]).toBe(colors.negative);
  expect(fills[2]).toBe(colors.positive);
  expect(new Set(fills).size).toBe(3);
  const first = await agent.prepareWithMeasurements();
  expect(first.measurements).toMatchObject({ ok: true, marks: [
    { label: 'Jan', measure: -20 }, { label: 'Feb', measure: 0, outline: 'selected' }, { label: 'Mar', measure: 8 },
  ] });
  draw(rows.map(r => r.id === 'm2' ? { ...r, actual: 109 } : r), 'm1');
  expect(first.current()).toBe(false);
  agent.dispose();
});

it('keeps a genuine zero and counts absent or non-finite inputs as omissions', () => {
  const { context, agent, draw } = setup();
  const zero = rows[1]!;
  const buttons = draw([zero, { ...zero, actual: null }, { ...zero, goal: null }, { ...zero, goal: Infinity }]);
  expect(buttons).toHaveLength(1);
  expect(buttons[0]!.getAttribute('aria-label')).toBe('Feb · 0 USD thousands');
  expect(context.read().charts).toMatchObject([{ marks: 1, omitted: 3, channels: { x: { domain: [-1, 1] } } }]);
  expect(draw([{ ...zero, actual: null }])).toHaveLength(0);
  expect(context.read().charts).toMatchObject([{ marks: 0, omitted: 1, actions: [] }]);
  agent.dispose();
});

it('sends the private key once on selection and null when the committed month is toggled off', () => {
  const { agent, draw, onSelect } = setup();
  const button = draw(rows)[0]!;
  act(() => { button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  expect(button.getAttribute('aria-pressed')).toBe('false');
  const active = draw(rows, 'm0')[0]!;
  expect(active.getAttribute('aria-pressed')).toBe('true');
  act(() => { active.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  expect(onSelect.mock.calls).toEqual([['m0'], [null]]);
  agent.dispose();
});

it('positions the $5k guide on the numeric scale and updates the description without adding a mark', () => {
  const context = createDashboardContext();
  function draw(threshold: 0 | 5, data = rows) {
    act(() => root.render(<DashboardContextProvider context={context}>
      <Variance rows={data} width={420} height={300} selected={null} onSelect={() => {}}
        threshold={threshold} screen={() => undefined} />
    </DashboardContextProvider>));
    const line = host.querySelector('svg > line')!;
    expect(line.getAttribute('x1')).toEqual(line.getAttribute('x2'));
    return Number(line.getAttribute('x1'));
  }
  const goal = draw(0);
  const threshold = draw(5);
  expect(threshold).toBeGreaterThan(goal);
  const [chart] = context.read().charts;
  expect(chart).toMatchObject({ marks: 3, details: { guide: 'Threshold', target: 5 } });
  draw(5, rows.map(row => ({ ...row, actual: 100 })));
  expect(context.read().charts[0]?.channels.x?.domain).toEqual([-5, 5]);
});
