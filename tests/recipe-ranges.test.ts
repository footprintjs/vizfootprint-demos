import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { endpoints } from '../web/site/recipes/ranges/series.js';
import { week } from '../web/site/recipes/prices/week.js';
import { rangeBand, rangeLayout } from '../web/site/recipes/ranges/geometry.js';
import { RangePlot, type RangeStyle } from '../web/site/recipes/ranges/plot.js';

const gap = week.map(row => row.period === 'Thu' ? { ...row, low: null } : row);
const styles: RangeStyle[] = ['columns', 'dumbbell', 'area', 'smooth'];

it.each([226, 1050])('keeps the endpoint halos inside the plot at width %i', width => {
  const { runs, baseline, x, y } = rangeLayout(width, 300, week);
  expect(runs.map(run => run.length)).toEqual([5]);
  expect(y(90)).toBe(baseline);
  expect(y(122)).toBe(28);
  expect(y(106)).toBe((baseline + 28) / 2);
  for (const p of runs.flat()) {
    expect(p.x - 12).toBeGreaterThan(34);
    expect(p.x + 12).toBeLessThan(width - 6);
    expect(p.low - p.high).toBeGreaterThan(24);
    expect(p.x).toBe(x(p.index));
  }
});

it.each(styles)('%s keeps empty periods and the same original indices for both targets', style => {
  const marks: unknown[] = [];
  const svg = renderToStaticMarkup(createElement('svg', null, createElement(RangePlot, {
    style, rows: gap, width: 226, height: 300,
    target(...args) { marks.push(args); return null; },
  })));
  const { x, y } = rangeLayout(226, 300, week);
  expect(marks).toEqual(week.flatMap((row, i) => i === 3 ? [] : [
    [i, 'low', x(i), y(row.low)], [i, 'high', x(i), y(row.high)],
  ]));
  expect(svg).toContain('>Thu</text>');
  if (style === 'columns' || style === 'dumbbell') {
    expect(svg.match(/data-range-(?:column|dumbbell)=/g)).toHaveLength(4);
  } else {
    expect(svg.match(/data-range-band=/g)).toHaveLength(1);
    const band = svg.match(/data-range-band="0" d="([^"]+)"/)?.[1];
    expect(band).toContain(String(x(2)));
    expect(band).not.toContain(String(x(4)));
    expect(band?.includes('C')).toBe(style === 'smooth');
  }
});

it('breaks the fill at missing, reversed or out-of-domain pairs and never fills a singleton', () => {
  for (const invalid of [{ low: null }, { high: null }, { low: 89 }, { high: 123 }, { high: 96 }, { low: NaN }]) {
    const rows = week.map((row, i) => i === 2 ? { ...row, ...invalid } : row);
    const { runs } = rangeLayout(640, 300, rows);
    expect(endpoints(rows).map(p => p.period)).toEqual(['Mon', 'Mon', 'Tue', 'Tue', 'Thu', 'Thu', 'Fri', 'Fri']);
    expect(runs.map(run => run.map(p => p.index))).toEqual([[0, 1], [3, 4]]);
  }
  expect(rangeBand(rangeLayout(640, 300, gap).runs[1]!, true)).toBeUndefined();
});

it('keeps both cubic controls at endpoint heights and spaces them evenly on each edge', () => {
  const [run] = rangeLayout(340, 300, week).runs;
  const band = rangeBand(run!, true)!;
  for (const bound of ['high', 'low'] as const) {
    const order = bound === 'high' ? run! : [...run!].reverse();
    const [, ...segments] = band[bound].split('C');
    expect(segments).toHaveLength(4);
    segments.forEach((segment, i) => {
      const a = order[i]!, b = order[i + 1]!;
      const dx = (b.x - a.x) / 3;
      expect(segment.trim().split(' ').map(Number)).toEqual([
        a.x + dx, a[bound], b.x - dx, b[bound], b.x, b[bound],
      ]);
    });
  }
});

it('keeps both 24px click targets separate throughout the allowed price edits', () => {
  const { y } = rangeLayout(226, 300, week);
  for (const point of endpoints(week)) {
    const row = week.find(d => d.period === point.period)!;
    expect(point.price).toBeGreaterThanOrEqual(point.min);
    expect(point.price).toBeLessThanOrEqual(point.max);
    const distance = point.bound === 'high' ? y(row.low) - y(point.min) : y(point.max) - y(row.high);
    expect(distance).toBeGreaterThan(24);
  }
});
