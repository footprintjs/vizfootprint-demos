import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Recipe, Scene } from '../web/site/recipes/catalog/contract.js';
import columns from '../web/site/recipes/catalog/perspective/columnpyramid.js';
import cylinder from '../web/site/recipes/catalog/perspective/cylinder.js';
import funnel from '../web/site/recipes/catalog/perspective/funnel3d.js';
import pyramid from '../web/site/recipes/catalog/perspective/pyramid3d.js';
import scatter from '../web/site/recipes/catalog/perspective/scatter3d.js';
import gauge from '../web/site/recipes/catalog/perspective/gauge.js';
import solid from '../web/site/recipes/catalog/perspective/solidgauge.js';
import timeline from '../web/site/recipes/catalog/perspective/timeline.js';
import variwide from '../web/site/recipes/catalog/perspective/variwide.js';

const perspective = [columns, cylinder, funnel, pyramid, scatter];
const draw = (r: Recipe, width = 360, edited = false, flat = false) => r.draw({ width, height: 350, edited, flat });
const svg = (s: Scene) => renderToStaticMarkup(createElement('svg', null, s.drawing));
const readings = (s: Scene) => s.points.map(({ label, value }) => [label, value]);
const labels = (s: Scene) => s.points.map((p) => p.label);

for (const recipe of [...perspective, gauge, solid, timeline, variwide]) {
  describe(recipe.title, () => {
    it('edits the picture and the measurements without renaming anything', () => {
      const original = draw(recipe);
      const edited = draw(recipe, 360, true);
      expect(labels(original)).toEqual(labels(edited));
      expect(new Set(labels(original)).size).toBe(original.points.length);
      expect(readings(original)).not.toEqual(readings(edited));
      expect(svg(original)).not.toEqual(svg(edited));
      expect(svg(draw(recipe))).toEqual(svg(original));
    });

    it('keeps real, distinct measurement targets at every sampled size and in both states', () => {
      for (const edited of [false, true]) {
        const baseline = readings(draw(recipe, 360, edited));
        for (const width of [360, 375, 430, 550, 672, 760]) {
          const original = draw(recipe, width, edited);
          const views = [original];
          if (perspective.includes(recipe)) {
            const flat = draw(recipe, width, edited, true);
            expect(svg(original)).not.toEqual(svg(flat));
            views.push(flat);
          }
          for (const view of views) {
            expect(readings(view)).toEqual(baseline);
            expect(svg(view)).not.toMatch(/NaN|Infinity|undefined/);
            view.points.forEach(({ value, x, y }, index) => {
              expect(Number.isFinite(value)).toBe(true);
              expect(Math.min(x, width - x, y, 350 - y)).toBeGreaterThanOrEqual(14);
              for (const other of view.points.slice(0, index)) {
                expect(Math.hypot(other.x - x, other.y - y)).toBeGreaterThanOrEqual(22);
              }
            });
          }
        }
      }
    });
  });
}

it('measures from the same zero line through the centre of each solid', () => {
  for (const recipe of [columns, cylinder]) {
    const { points } = draw(recipe);
    expect(points).toEqual(draw(recipe, 360, false, true).points);
    for (const { y, value } of points) expect(282 - y).toBeCloseTo((234 * value) / 100);
  }
});

it('uses top diameter for visitors and conserves membership on the tier transfer', () => {
  for (const edited of [false, true]) {
    for (const { value, x } of draw(funnel, 360, edited).points) {
      expect(2 * (x - 123)).toBeCloseTo((206 * value) / 1000);
    }
    const tiers = draw(pyramid, 360, edited).points;
    expect(tiers.reduce((n, p) => n + p.value, 0)).toBe(200);
    let sum = 0;
    for (const { y, value } of tiers) {
      expect((y - 26) / 266).toBeCloseTo((sum + value / 2) / 200);
      sum += value;
    }
  }
});

it('raises C without moving the survey site in plan view', () => {
  for (const flat of [true, false]) {
    const initial = draw(scatter, 360, false, flat);
    const raised = draw(scatter, 360, true, flat);
    const before = initial.points.find((p) => p.label === 'C height (7 m east, 2 m north)')!;
    const after = raised.points.find((p) => p.label === 'C height (7 m east, 2 m north)')!;
    expect(after.x).toBe(before.x);
    expect(before.y - after.y).toBeCloseTo(flat ? 0 : (3 / 10) * 134);
    expect(after.value - before.value).toBe(3);
    expect(svg(initial)).not.toBe(svg(raised));
  }
});

it('locates each reading on the dial or the correct progress track', () => {
  for (const edited of [false, true]) {
    for (const recipe of [gauge, solid]) {
      draw(recipe, 360, edited).points.forEach(({ x, y, value }, i) => {
        const dy = y - (recipe === gauge ? 184 : 180);
        const dx = x - 180;
        const angle = recipe === gauge ? -210 + 2.4 * value : -90 + 2.7 * value;
        expect(Math.hypot(dx, dy)).toBeCloseTo(recipe === gauge ? 118 : 135 - 37 * i);
        expect((Math.atan2(dy, dx) * 180) / Math.PI).toBeCloseTo(angle);
      });
    }
  }
});

it('moves only the packing time by 10% of the total time span', () => {
  const before = draw(timeline).points;
  const after = draw(timeline, 360, true).points;
  after.forEach((p, i) => expect(p.x - before[i]!.x).toBeCloseTo(p.label === 'Packed' ? 26.8 : 0));
});

it('maps area to harvested tonnes and keeps field widths constant after a yield change', () => {
  for (const edited of [false, true]) {
    const scene = draw(variwide, 360, edited);
    let start = 42;
    let tonnes = 0;
    scene.points.forEach(({ x, y }, i) => {
      const width = ([4, 6, 3, 5][i]! * (360 - 58)) / 18;
      expect(x).toBeCloseTo(start + width / 2);
      tonnes += (width * (282 - y)) / (((360 - 58) / 18) * 23.4);
      start += width;
    });
    expect(tonnes).toBeCloseTo(edited ? 110 : 98);
    expect(scene.note).toContain(edited ? '110 tonnes' : '98 tonnes');
  }
});
