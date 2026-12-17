// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { layerAddress } from 'vizfootprint/def';
import { createDashboardContext, DashboardContextProvider } from 'vizfootprint-ui/context';
import { createVizDashboardAssistant } from 'vizfootprint-ui/pointer';
import { applyMeasurementUpdate } from 'vizfootprint-ui/screen';
import type { Month } from '../web/site/recipes/contract.js';
import Trend from '../web/site/recipes/trend/index.js';
import { monthly } from '../web/site/recipes/trend/monthly.js';

const actualId = layerAddress('sales', 'actual');
const averageId = layerAddress('sales', 'average');
const labels = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const months = (...sales: (number | null)[]): Month[] => sales.map((actual, i) => ({
  id: 'm' + i, label: labels[i]!, actual, goal: 100, prior: 50,
}));
const year = months(30, 60, 45, 75, 65, 60, 55, 80, 70, 80, 95, 100);

function mount() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // Only the painted-size check needs a substitute in jsdom.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 20, 20));
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const context = createDashboardContext();
  const agent = createVizDashboardAssistant(context, {
    frames: ['sales'], scope: () => 'sample', revision: () => String(context.read().revision),
    charts: [actualId, averageId].map(viewId => ({ viewId, title: viewId, field: 'label', shareField: true, unit: 'USD thousands' })),
  });
  const onSelect = vi.fn();
  function draw(rows: Month[], selected: string | null = null) {
    act(() => root.render(<DashboardContextProvider context={context} dataVersion="year">
      <Trend rows={rows} width={720} height={340} selected={selected} onSelect={onSelect} screen={agent.marks} />
    </DashboardContextProvider>));
  }
  function close() {
    act(() => root.unmount());
    host.remove();
    agent.dispose();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
  return { host, context, agent, onSelect, draw, close };
}

it('requires three complete months, counts a measured zero and restarts after a missing month', () => {
  const { average } = monthly(months(0, 6, 9, null, 6, 9, 21));
  expect(average.map(d => [d.category, d.value])).toEqual([
    ['Mar', 5], ['Apr', NaN], ['May', NaN], ['Jun', NaN], ['Jul', 12],
  ]);
  expect(monthly(months(1, 2)).average).toEqual([]);
});

it('keeps both layers on the same axes and reads twelve sales values and ten window endpoints', async t => {
  const { draw, host, context, agent, close } = mount();
  t.onTestFinished(close);
  draw(year);
  const descriptions = context.read().charts;
  expect(descriptions).toHaveLength(3);
  expect(descriptions).toEqual(expect.arrayContaining([
    expect.objectContaining({ viewId: 'sales', kind: 'frame' }),
    expect.objectContaining({ viewId: actualId, kind: 'bar', marks: 12 }),
    expect.objectContaining({ viewId: averageId, kind: 'line', marks: 10 }),
  ]));
  for (const chart of descriptions) {
    expect(chart.channels?.x?.domain).toEqual(labels);
    expect(chart.channels?.y?.domain).toEqual(descriptions[0]!.channels?.y?.domain);
  }
  // March and its own rolling mean are both 45. Compare the two SVG origins too.
  const bar = host.querySelectorAll('.vzf-barrect')[2]!;
  const dot = host.querySelector('.vzf-line-dot')!;
  const css = (el: Element) => el.closest<HTMLElement>('[data-layer]')!.style;
  const attr = (el: Element, name: string) => Number(el.getAttribute(name));
  expect(parseFloat(css(dot).left) + attr(dot, 'cx')).toBeCloseTo(
    parseFloat(css(bar).left) + attr(bar, 'x') + attr(bar, 'width') / 2);
  expect(parseFloat(css(dot).top) + attr(dot, 'cy')).toBeCloseTo(parseFloat(css(bar).top) + attr(bar, 'y'));
  const turn = await agent.prepareWithMeasurements();
  const snapshot = applyMeasurementUpdate(undefined, turn.measurements);
  expect(snapshot?.marks).toHaveLength(22);
  expect(snapshot?.marks[12]).toMatchObject({ label: 'Mar', measure: 45 });
  expect(snapshot?.marks[13]).toMatchObject({ label: 'Apr', measure: 60 });
  turn.acknowledge();
  draw(year.map(row => row.id === 'm0' ? { ...row, actual: 36 } : row));
  expect(turn.current()).toBe(false);
  const updated = await agent.prepareWithMeasurements(true);
  expect(updated.measurements).toMatchObject({ kind: 'delta' });
  const fresh = applyMeasurementUpdate(snapshot, updated.measurements);
  expect(fresh?.marks[12]).toMatchObject({ label: 'Mar', measure: 47 });
  expect(fresh?.marks[13]).toMatchObject({ label: 'Apr', measure: 60 });
});

it('uses the month id for a bar press, outlines both marks and clears on a repeated press', async t => {
  const { draw, host, onSelect, agent, close } = mount();
  t.onTestFinished(close);
  draw(year);
  const click = () => act(() => { host.querySelectorAll('.vzf-barrect')[2]!.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  click();
  expect(onSelect).toHaveBeenCalledExactlyOnceWith('m2');
  draw(year, 'm2');
  const turn = await agent.prepareWithMeasurements();
  const snapshot = applyMeasurementUpdate(undefined, turn.measurements);
  expect(snapshot?.marks.filter(m => m.outline === 'selected').map(m => m.label)).toEqual(['Mar', 'Mar']);
  click();
  expect(onSelect).toHaveBeenLastCalledWith(null);
});

it('previews only the matching month across the two layers without selecting it', t => {
  const { draw, host, onSelect, close } = mount();
  t.onTestFinished(close);
  draw(year);
  const bars = host.querySelectorAll('.vzf-barrect');
  const dots = host.querySelectorAll('.vzf-line-dot');
  const preview = (event: string) => act(() => {
    bars[3]!.dispatchEvent(new MouseEvent(event, { bubbles: true }));
  });
  preview('pointerover');
  expect([...dots].filter(d => d.hasAttribute('data-hovered'))).toEqual([dots[1]]);
  preview('pointerout');
  expect(host.querySelector('.vzf-line-dot[data-hovered]')).toBeNull();
  expect(onSelect).not.toHaveBeenCalled();
});

it('keeps a gap in the shared domain without a replacement column or average', async t => {
  const { draw, host, context, agent, close } = mount();
  t.onTestFinished(close);
  draw(months(12, 15, 18, 21, null, 42, 48, 60, 72));
  expect(host.querySelectorAll('.vzf-barrect')).toHaveLength(8);
  expect(host.querySelectorAll('.vzf-line-dot')).toHaveLength(4);
  // Each complete run has its own path. No line touches the three incomplete windows.
  const points = [...host.querySelectorAll('.vzf-line-dot')].map(dot =>
    dot.getAttribute('cx') + ',' + dot.getAttribute('cy'));
  const paths = [...host.querySelectorAll('.vzf-line-path')].map(path => path.getAttribute('d'));
  expect(paths).toEqual(['M' + points[0] + ' L' + points[1], 'M' + points[2] + ' L' + points[3]]);
  const chart = (id: string) => context.read().charts.find(c => c.viewId === id);
  expect(chart(actualId)).toMatchObject({ marks: 8, omitted: 1 });
  expect(chart(averageId)).toMatchObject({ marks: 4, omitted: 3 });
  const turn = await agent.prepareWithMeasurements();
  const snapshot = applyMeasurementUpdate(undefined, turn.measurements);
  expect(snapshot?.marks.slice(8).map(m => m.label)).toEqual(['Mar', 'Apr', 'Aug', 'Sep']);
});
