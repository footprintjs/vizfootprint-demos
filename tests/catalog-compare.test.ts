import { it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Recipe } from '../web/site/recipes/catalog/contract.js';
import bubble from '../web/site/recipes/catalog/compare/bubble.js';
import bullet from '../web/site/recipes/catalog/compare/bullet.js';
import errorbar from '../web/site/recipes/catalog/compare/errorbar.js';
import pareto from '../web/site/recipes/catalog/compare/pareto.js';
import xrange from '../web/site/recipes/catalog/compare/xrange.js';
import { bands } from '../web/site/recipes/catalog/compare/stacks.js';

function draw(recipe: Recipe, edited = true) {
  return recipe.draw({ width: 360, height: 350, edited, flat: false });
}

function find(recipe: Recipe, label: string, edited = true) {
  return draw(recipe, edited).points.find((p) => p.label === label)!;
}

it('changes paid area in proportion to the count without moving the trial and visitor readings', () => {
  const area = (edited: boolean) => {
    const svg = renderToStaticMarkup(draw(bubble, edited).drawing);
    return Number(svg.match(/<circle .*? r="([^"]+)"/)?.[1]) ** 2 * Math.PI;
  };
  expect(area(true) / area(false)).toBeCloseTo(32 / 18);
  expect(find(bubble, 'Bay visitors')).toStrictEqual(find(bubble, 'Bay visitors', false));
  expect(find(bubble, 'Bay trials')).toStrictEqual(find(bubble, 'Bay trials', false));
});

it('separates a fulfilled order count from its identical target', () => {
  const goal = find(bullet, 'West goal');
  expect(goal.value).toBe(85);
  const actual = find(bullet, 'West fulfilled');
  expect(actual.x).toBe(goal.x);
  expect(actual.y).toBeGreaterThan(goal.y);
  expect(find(bullet, 'West fulfilled', false).value).toBe(63);
});

it('keeps both ends of a zero-duration interval and spans the real overlap', () => {
  const start = find(xrange, 'Publish start'),
    end = find(xrange, 'Publish end');
  expect(start.x).toBe(end.x);
  expect(start.y).not.toBe(end.y);
  const review = find(xrange, 'Review start');
  expect(find(xrange, 'Import end', false).x).toBe(review.x);
  expect(find(xrange, 'Import end').value - review.value).toBe(1);
});

it('does not move either coincident percentile to invent a value', () => {
  const lower = find(errorbar, 'East P10'),
    median = find(errorbar, 'East median');
  expect(lower.value).toBe(23);
  expect(lower.y).toBe(median.y);
  expect(lower.x).toBeLessThan(median.x);
  expect(find(errorbar, 'West P90').value).toBe(85);
});

it('reranks cases, recalculates cumulative percentages and ends at 100%', () => {
  const values = (edited: boolean) => draw(pareto, edited).points.map((p) => p.value);
  expect(values(false)).toEqual([36, 45, 24, 75, 14, 92.5, 6, 100]);
  expect(values(true)).toEqual([36, 37.9, 29, 68.4, 24, 93.7, 6, 100]);
  expect(find(pareto, 'Returns cases').x).toBeLessThan(find(pareto, 'Broken cases').x);
});

it('accumulates negatives separately from positives', () => {
  expect(bands([30, -28, -18], 'signed').map((p) => [p.start, p.end])).toEqual([
    [0, 30],
    [0, -28],
    [-28, -46],
  ]);
});
it('centres the stack on the monthly total without changing any values', () => {
  const values = [19, 30, 28];
  const stream = bands(values, 'stream');
  expect(stream.map((p) => p.value)).toEqual(values);
  expect(stream[0]!.start).toBe(-38.5);
  expect(stream.at(-1)!.end).toBe(38.5);
});
it('normalizes before rounding', () => {
  const percent = bands([19, 30, 28], 'percent');
  expect(percent[1]!.value).toBeCloseTo(3000 / 77, 8);
  expect(percent.at(-1)!.end).toBeCloseTo(100, 8);
});
