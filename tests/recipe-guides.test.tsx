// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { createDashboardContext, DashboardContextProvider } from 'vizfootprint-ui/context';
import Compare from '../web/site/recipes/compare/index.js';
import type { Guide, Month } from '../web/site/recipes/contract.js';
import { salesGuide } from '../web/site/recipes/guides.js';
import Trend from '../web/site/recipes/trend/index.js';

const months = (...values: (number | null)[]): Month[] => values.map((actual, i) => ({
  id: String(i), label: 'Month ' + i, actual, prior: 30, goal: 35,
}));

it('uses only nonnegative finite current sales, counts zero and leaves gaps out of both statistics', () => {
  const rows = months(12, null, 0, -1, NaN, 9, Infinity);
  expect(salesGuide(rows, 'off')).toBeUndefined();
  expect(salesGuide(rows, 'mean')).toEqual({ label: 'Mean sales', value: 7 });
  expect(salesGuide(rows, 'median')).toEqual({ label: 'Median sales', value: 9 });
  expect(salesGuide(months(10, 2, 1, 5), 'median')?.value).toBe(3.5);
  expect(rows[0]!.actual).toBe(12);
  for (const mode of ['mean', 'median'] as const) {
    expect(salesGuide([], mode)).toBeUndefined();
    expect(salesGuide(months(null, -1, NaN), mode)).toBeUndefined();
    expect(salesGuide(months(0), mode)?.value).toBe(0);
    expect(salesGuide(months(Number.MAX_VALUE, Number.MAX_VALUE), mode)?.value).toBe(Number.MAX_VALUE);
  }
});

it.for(['trend', 'compare'])('updates one native guide and its context on %s', (recipe, t) => {
  const Chart = recipe === 'trend' ? Trend : Compare;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const context = createDashboardContext({ includeValues: false });
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  t.onTestFinished(() => {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });
  function draw(guide?: Guide, selected: string | null = null, middle = 15) {
    act(() => root.render(<DashboardContextProvider context={context}>
      <Chart rows={months(0, middle, 45)} width={320} height={280} selected={selected}
        onSelect={() => {}} screen={() => undefined} guide={guide} />
    </DashboardContextProvider>));
  }
  const line = () => host.querySelector('.vzf-y-target line');
  const label = () => host.querySelector('.vzf-y-target-label')?.textContent;
  const title = () => context.read().charts.find(chart => chart.kind === 'frame')?.title;
  draw();
  expect(line()).toBeNull();
  draw('mean', '1');
  expect(host.querySelectorAll('.vzf-y-target line')).toHaveLength(1);
  expect(label()).toBe('Mean sales: 20');
  expect(title()).toContain('Mean sales');
  expect(title()).not.toContain('20');
  const original = Number(line()!.getAttribute('y1'));
  draw('mean', '2', 18);
  expect(label()).toBe('Mean sales: 21');
  expect(Number(line()!.getAttribute('y1'))).toBeLessThan(original);
  draw('median', '2', 18);
  expect(label()).toBe('Median sales: 18');
  expect(title()).toContain('Median sales');
  expect(host.querySelector('svg[aria-label*="Median sales: 18"]')).toBeTruthy();
  draw('off', '2');
  expect(line()).toBeNull();
  expect(title()).not.toContain('Median sales');
});
