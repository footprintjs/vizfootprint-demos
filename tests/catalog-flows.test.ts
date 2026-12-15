import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Recipe, Scene } from '../web/site/recipes/catalog/contract.js';
import sankey from '../web/site/recipes/catalog/flows/sankey.js';
import arc from '../web/site/recipes/catalog/flows/arcdiagram.js';
import wheel from '../web/site/recipes/catalog/flows/dependencywheel.js';
import organization from '../web/site/recipes/catalog/flows/organization.js';
import tree from '../web/site/recipes/catalog/flows/treegraph.js';
import sunburst from '../web/site/recipes/catalog/flows/sunburst.js';
import packed from '../web/site/recipes/catalog/flows/packedbubble.js';
import venn from '../web/site/recipes/catalog/flows/venn.js';
import funnel from '../web/site/recipes/catalog/flows/funnel.js';
import pyramid from '../web/site/recipes/catalog/flows/pyramid.js';

const draw = (recipe: Recipe, edited = false, width = 360) => recipe.draw({ width, height: 350, edited, flat: false });
const svg = (scene: Scene) => renderToStaticMarkup(createElement('svg', null, scene.drawing));
const counts = (scene: Scene) => Object.fromEntries(scene.points.map((p) => [p.label, p.value]));
const circles = (scene: Scene) =>
  Array.from(svg(scene).matchAll(/<circle cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/g), (m) => ({
    x: Number(m[1]),
    y: Number(m[2]),
    r: Number(m[3]),
  }));

for (const recipe of [sankey, arc, wheel, organization, tree, sunburst, packed, venn, funnel, pyramid]) {
  it(`${recipe.title} keeps stable, distinct targets and prints every quantity`, () => {
    const original = draw(recipe);
    const changed = draw(recipe, true);
    expect(Object.keys(counts(original))).toEqual(Object.keys(counts(changed)));
    expect(counts(original)).not.toEqual(counts(changed));
    expect(svg(original)).not.toEqual(svg(changed));
    for (const edited of [false, true]) {
      for (const width of [360, 390, 512, 640, 760]) {
        const scene = draw(recipe, edited, width);
        const drawing = svg(scene);
        expect(drawing).not.toMatch(/NaN|undefined|Infinity/);
        expect(counts(scene)).toEqual(counts(edited ? changed : original));
        expect(Object.keys(counts(scene))).toHaveLength(scene.points.length);
        const printed = Array.from(drawing.matchAll(/>(\d+)<\/text>/g), (m) => Number(m[1])).sort();
        expect(printed).toEqual(scene.points.map((p) => p.value).sort());
        scene.points.forEach(({ x, y }, i) => {
          expect(Math.min(x, width - x, y, 350 - y)).toBeGreaterThanOrEqual(14);
          for (const p of scene.points.slice(i + 1)) expect(Math.hypot(p.x - x, p.y - y)).toBeGreaterThanOrEqual(24);
        });
      }
    }
  });
}

for (const edited of [false, true]) {
  const state = edited ? 'edited' : 'original';
  it(`balances every node against its incident links in the ${state} networks`, () => {
    for (const [recipe, delimiter, sum] of [
      [sankey, ' to ', 100],
      [arc, ' and ', edited ? 94 : 86],
      [wheel, ' and ', edited ? 95 : 89],
    ] as const) {
      const { points } = draw(recipe, edited);
      const edges = points.filter((p) => p.label.includes(delimiter));
      expect(edges.reduce((n, p) => n + p.value, 0)).toEqual(sum);
      for (const p of points.filter((p) => !edges.includes(p))) {
        const touching = edges.filter((edge) => edge.label.split(delimiter).includes(p.label));
        expect(p.value).toBe(touching.reduce((n, edge) => n + edge.value, 0));
      }
    }
  });

  it(`reconciles the ${state} guide and includes each manager once`, () => {
    const book = counts(draw(tree, edited));
    expect(counts(draw(sunburst, edited))).toEqual(book);
    expect(book).toEqual({
      Guide: edited ? 108 : 100,
      Basics: 44,
      Setup: 24,
      Search: 20,
      Studio: edited ? 64 : 56,
      Charts: edited ? 38 : 30,
      Share: 26,
    });
    expect(draw(organization, edited).points.map((p) => p.value)).toEqual(
      edited ? [28, 16, 11, 7, 8, 6, 4] : [26, 14, 11, 5, 8, 6, 4],
    );
  });

  it(`packs the ${state} bubbles without overlap, in proportion to plays`, () => {
    const scene = draw(packed, edited);
    const discs = circles(scene);
    expect(discs).toHaveLength(7);
    discs.forEach(({ x, y, r }, i) => {
      expect(r ** 2 / scene.points[i]!.value).toBeCloseTo(discs[0]!.r ** 2 / scene.points[0]!.value, 9);
      expect(Math.min(x, 360 - x, y, 350 - y)).toBeGreaterThan(r);
      for (const b of discs.slice(i + 1)) expect(Math.hypot(x - b.x, y - b.y)).toBeGreaterThan(r + b.r);
    });
  });

  it(`gives the ${state} Venn intersection the area of the shared readership`, () => {
    const scene = draw(venn, edited);
    const [a, b] = circles(scene);
    const d = b!.x - a!.x,
      r = a!.r,
      s = b!.r;
    const sector = (x: number, y: number) => {
      const angle = 2 * Math.acos((x * x + d * d - y * y) / (2 * x * d));
      return (x * x * (angle - Math.sin(angle))) / 2;
    };
    const areaPerReader = (Math.PI * s * s) / 74;
    expect((sector(r, s) + sector(s, r)) / areaPerReader).toBeCloseTo(edited ? 40 : 28, 8);
    expect(scene.points.map((p) => p.value)).toEqual(edited ? [36, 40, 34] : [36, 28, 46]);
  });

  it(`scales ${state} funnel widths and pyramid areas independently`, () => {
    const visitors = draw(funnel, edited).points;
    expect(visitors.map((v) => v.value)).toEqual([100, 74, 52, edited ? 35 : 27]);
    for (const v of visitors) expect((v.x - 120) / 107).toBeCloseTo(v.value / 100);
    const bands = draw(pyramid, edited);
    const areas = Array.from(
      svg(bands).matchAll(/d="M([\d.]+) ([\d.]+) H([\d.]+) L([\d.]+) ([\d.]+) H([\d.]+) Z"/g),
      (m) => ((Number(m[3]) - Number(m[1]) + Number(m[4]) - Number(m[6])) * (Number(m[5]) - Number(m[2]))) / 2,
    );
    expect(areas).toHaveLength(4);
    areas.forEach((area, i) => expect(area / (107 * 326)).toBeCloseTo(bands.points[i]!.value / 100, 8));
  });
}
