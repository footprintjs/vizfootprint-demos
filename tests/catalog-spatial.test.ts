import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Recipe } from '../web/site/recipes/catalog/contract.js';
import bellcurve, { fit } from '../web/site/recipes/catalog/spatial/bellcurve.js';
import contour, { elevation, radius } from '../web/site/recipes/catalog/spatial/contour.js';
import tilemap from '../web/site/recipes/catalog/spatial/tilemap.js';
import polygon, { survey } from '../web/site/recipes/catalog/spatial/polygon.js';
import vector, { current } from '../web/site/recipes/catalog/spatial/vector.js';
import windbarb, { feathers } from '../web/site/recipes/catalog/spatial/windbarb.js';
import item, { seats } from '../web/site/recipes/catalog/spatial/item.js';
import pictorial from '../web/site/recipes/catalog/spatial/pictorial.js';
import variablepie, { routes } from '../web/site/recipes/catalog/spatial/variablepie.js';
import wordcloud, { cloud } from '../web/site/recipes/catalog/spatial/wordcloud.js';

const scene = (recipe: Recipe, width = 360, edited = false) => recipe.draw({ width, height: 350, edited, flat: false });
const values = (recipe: Recipe, edited = false) => scene(recipe, 360, edited).points.map((p) => p.value);

describe('Harbor catalog', () => {
  const examples: Recipe[] = [
    bellcurve,
    contour,
    tilemap,
    polygon,
    vector,
    windbarb,
    item,
    pictorial,
    variablepie,
    wordcloud,
  ];
  for (const recipe of examples) {
    it(`${recipe.title} preserves labels and keeps its targets inside the plot`, () => {
      const labels = scene(recipe).points.map((p) => p.label);
      expect(new Set(labels).size).toBe(labels.length);
      expect(values(recipe, true)).not.toEqual(values(recipe));
      for (const edited of [false, true]) {
        for (const width of [360, 378, 411, 512, 650, 760]) {
          const { points, drawing, omitted } = scene(recipe, width, edited);
          expect(omitted ?? 0).toBe(0);
          expect(points.map((p) => p.label)).toEqual(labels);
          expect(points.map((p) => p.value)).toEqual(values(recipe, edited));
          expect(renderToStaticMarkup(createElement('svg', {}, drawing))).not.toMatch(/NaN|Infinity/);
          for (const [i, p] of points.entries()) {
            expect(Math.min(p.x, p.y, width - p.x, 350 - p.y)).toBeGreaterThanOrEqual(14);
            expect(Number.isFinite(p.value)).toBe(true);
            for (const q of points.slice(i + 1)) expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeGreaterThanOrEqual(22);
          }
        }
      }
    });
  }

  it('uses the sample deviation and reports percent density at each tick', () => {
    const { mean, sd, density } = fit([1, 2, 3]);
    expect(mean).toBe(2);
    expect(sd).toBe(1);
    expect(density(mean)).toBeCloseTo(100 / Math.sqrt(2 * Math.PI));
    expect(density(1)).toBe(density(3));
    expect(() => fit([1, 1])).toThrow();
    expect(() => fit([1])).toThrow();
    expect(values(bellcurve)).toEqual(values(bellcurve).reverse());
  });

  it('reads the same heights back from points on every isoline', () => {
    for (const peak of [44, 56]) {
      for (let level = 0; level < peak; level += 10) {
        for (let k = 0; k < 180; k++) {
          const a = (2 * Math.PI * k) / 180;
          const r = radius(a, level, peak);
          const east = r * Math.cos(a),
            north = r * Math.sin(a);
          expect(elevation(east, north, peak)).toBeCloseTo(level, 9);
          expect(Math.abs(124 * east)).toBeLessThan(170);
          expect(Math.abs(124 * north)).toBeLessThan(150);
        }
      }
    }
    expect(Math.min(...values(contour))).toBeGreaterThan(0);
  });

  it('edits Elm without moving any tile', () => {
    const original = scene(tilemap).points;
    const next = scene(tilemap, 360, true).points;
    expect(next).toEqual(original.map((p) => (p.label === 'Elm' ? { ...p, value: p.value + 24 } : p)));
  });

  it('computes survey area and centroid independently of winding', () => {
    const triangle = [
      [0, 0],
      [6, 0],
      [0, 3],
    ] as const;
    expect(survey(triangle)).toEqual({ area: 9, east: 2, north: 1 });
    expect(survey([...triangle].reverse())).toEqual(survey(triangle));
    expect(() =>
      survey([
        [0, 0],
        [1, 1],
        [2, 2],
      ]),
    ).toThrow();
    expect(values(polygon, true)[0]! - values(polygon)[0]!).toBe((18 * (113 - 65)) / 2);
  });

  it('reverses the vertical component for screen coordinates and uses the vector norm', () => {
    expect(current(0.6, 0.8).speed).toBe(1);
    expect(current(0, 1).dy).toBe(-current(1, 0).dx);
    expect(values(vector, true)[5]).toBe(1.49);
  });

  it('builds half barbs, full barbs and pennants with correct nearest-five rounding', () => {
    expect(feathers(0)).toEqual({ flags: 0, long: 0, short: 0 });
    expect(feathers(65)).toEqual({ flags: 1, long: 1, short: 1 });
    for (let n = 0; n <= 110; n++) {
      const { flags, long, short } = feathers(n);
      expect(flags * 50 + long * 10 + short * 5).toBe(5 * Math.round(n / 5));
    }
  });

  it('conserves seats, with one non-overlapping circle per seat', () => {
    const marks = seats();
    for (const edit of [false, true]) expect(values(item, edit).reduce((a, b) => a + b)).toBe(marks.length);
    for (const [i, p] of marks.entries()) {
      for (const q of marks.slice(i + 1)) expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeGreaterThan(14);
    }
  });

  it('moves the battery fill 80 pixels for 40 percentage points', () => {
    expect(scene(pictorial).points[1]!.y - scene(pictorial, 360, true).points[1]!.y).toBe(80);
  });

  it('uses rider share for angles and duration for radii', () => {
    for (const edit of [false, true]) {
      const wedges = routes(edit);
      const total = edit ? 264 : 240;
      expect(wedges.at(-1)!.end).toBeCloseTo(2 * Math.PI);
      for (const w of wedges) {
        expect((w.end - w.start) / (2 * Math.PI)).toBeCloseTo(w.riders / total);
        expect(w.radius).toBe(w.minutes * 4);
      }
    }
  });

  it('packs all words and dot halos without collisions at every supported pixel width', () => {
    for (const edit of [false, true]) {
      for (let width = 360; width <= 760; width++) {
        const words = cloud(width, 350, edit);
        expect(words.length, `width ${width}, edited ${edit}`).toBe(16);
        const collision = words.some(({ box: a }, i) =>
          words
            .slice(i + 1)
            .some(({ box: b }) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top),
        );
        expect(collision).toBe(false);
      }
    }
  });
});
