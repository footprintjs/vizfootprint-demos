// @vitest-environment jsdom
// @vitest-environment-options {"url":"http://127.0.0.1/"}
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import ChartIntent, { type Goal } from '../web/site/intent/ChartIntent.js';

it('reasserting a goal cancels a pending answer and clears any prior attribution', async t => {
  const meta = document.head.appendChild(document.createElement('meta'));
  meta.name = 'chart-intent-model';
  meta.content = 'claude-haiku-4-5';
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  t.onTestFinished(() => {
    act(() => root.unmount());
    host.remove();
    meta.remove();
    vi.unstubAllGlobals();
  });

  // Resolve even after cancellation to exercise the late-answer check.
  const pending: { signal: AbortSignal; reply: (intent: Goal) => void }[] = [];
  vi.stubGlobal('fetch', (_url: string, { signal }: RequestInit) => new Promise(resolve => {
    pending.push({ signal: signal!, reply: intent => resolve(Response.json({ intent })) });
  }));
  act(() => root.render(<ChartIntent revision="1" title="Annual totals" period="year"
    measure="Count" categoryLabel="Regions"
    series={[{ time: '2023-01-01', value: 2 }, { time: '2024-01-01', value: 4 }]}
    categories={[{ category: 'East', value: 3 }, { category: 'West', value: 1 }]} />));
  const form = host.querySelector('form')!;
  const ask = () => {
    form.querySelector('input')!.value = 'Compare regions';
    act(() => form.requestSubmit());
    return pending.shift()!;
  };
  const click = (name: string) => act(() => [...host.querySelectorAll('button')].find(b => b.textContent === name)!.click());
  const current = () => host.querySelector('[data-intent]')!.getAttribute('data-intent');

  const late = ask();
  click('Trend');
  expect(late.signal.aborted).toBe(true);
  await act(async () => late.reply('compare'));
  expect(current()).toBe('trend');
  expect(form.textContent).not.toContain('Claude Haiku chose');

  const active = ask();
  await act(async () => active.reply('compare'));
  expect(current()).toBe('compare');
  expect(form.textContent).toContain('Claude Haiku chose compare.');
  click('Compare');
  expect(form.textContent).not.toContain('Claude Haiku chose');
  click('Trend');
  click('Compare');
  expect(form.textContent).not.toContain('Claude Haiku chose');
});

it('names a split tie in a capped comparison and retains every tied entry in the table', async t => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  t.onTestFinished(() => {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });
  const draw = (values: number[]) => act(() => root.render(
    <ChartIntent revision="1" title="Weekly totals" period="week" measure="Cases" categoryLabel="Areas"
      series={[]} categories={values.map((value, i) => ({ category: 'Area ' + i, value }))} />));
  const first = [12, 11, 10, 9, 8, 7, 2, 2];
  draw([...first, 2, 2, 1, 0]);
  act(() => [...host.querySelectorAll('button')].find(b => b.textContent === 'Compare')!.click());
  expect(host.textContent).toContain('2 more entries tie the last bar at 2');
  expect(host.querySelectorAll('tbody tr')).toHaveLength(12);
  expect([...host.querySelectorAll('tbody td')].filter(c => c.textContent === '2')).toHaveLength(4);
  draw([...first, 2, 1, 0]);
  expect(host.textContent).toContain('1 more entry ties the last bar at 2');
  draw([...first, 1, 1, 0]);
  expect(host.textContent).not.toContain('the last bar');
});
