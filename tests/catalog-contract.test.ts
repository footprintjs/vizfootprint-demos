import { it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { catalog } from '../web/site/recipes/catalog/registry.js';

it('keeps a unique address for each example', () => {
  expect(catalog).toHaveLength(37);
  expect(new Set(catalog.map((row) => row.id)).size).toBe(catalog.length);
});

it.each(catalog)('keeps $id addressable after edits, resize and projection changes', async (entry) => {
  const { default: recipe } = await entry.load();
  const initial = recipe.draw({ width: 360, height: 350, edited: false, flat: false });
  const labels = new Set(initial.points.map((p) => p.label));
  expect(labels.size).toBe(initial.points.length);
  expect(labels.size).toBeGreaterThan(0);
  expect(!!entry.perspective).toBe(!!recipe.flatEncoding);
  const values = (points: typeof initial.points) => new Map(points.map((p) => [p.label, p.value]));
  const editedValues = values(recipe.draw({ width: 360, height: 350, edited: true, flat: false }).points);
  expect(editedValues).not.toEqual(values(initial.points));
  for (const width of [360, 417, 547, 629, 760]) {
    for (const flat of entry.perspective ? [false, true] : [false]) {
      for (const edited of [false, true]) {
        const scene = recipe.draw({ width, height: 350, edited, flat });
        expect(scene.points.length).toBe(labels.size);
        expect(values(scene.points)).toEqual(edited ? editedValues : values(initial.points));
        const svg = renderToStaticMarkup(scene.drawing);
        expect(svg).not.toMatch(/NaN|Infinity|(?:width|height|r|rx|ry)="-/);
        for (const [i, p] of scene.points.entries()) {
          expect(p.x >= 12 && p.x <= width - 12 && p.y >= 12 && p.y <= 338 && Number.isFinite(p.value), p.label).toBe(
            true,
          );
          for (const q of scene.points.slice(i + 1)) {
            const distance = Math.hypot(p.x - q.x, p.y - q.y);
            expect(distance, p.label + ' / ' + q.label).toBeGreaterThanOrEqual(24);
          }
        }
      }
    }
  }
});
