// Use drawn dot centers as an independent oracle for both gestures.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: process.env.VZF_CHROME });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.goto(process.argv[2] ?? 'http://localhost:5293/recipes/nearby/');
  const items = page.locator('tbody button');
  const clear = page.getByRole('button', { name: 'Clear' });
  const marks = page.locator('circle[data-vzf-nearby]');
  const centers = () => marks.evaluateAll(nodes => nodes.map(node => {
    const r = node.getBoundingClientRect();
    return { id: node.dataset.vzfNearby, x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }));

  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 860 });
    await page.getByRole('heading', { name: 'All trips · 28' }).waitFor();
    await marks.first().waitFor();
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const dots = await centers();
    assert.equal(dots.length, 28);
    const point = dots.find(d => d.id === 'R09');
    const distance = d => Math.hypot(point.x - d.x, point.y - d.y);
    const closest = [...dots].sort((a, b) => distance(a) - distance(b));
    const expected = closest.filter(d => distance(d) <= Math.min(100, distance(closest[3]))).map(d => d.id);
    assert.deepEqual(expected.slice(0, 2), ['R08', 'R09']);

    await page.mouse.click(point.x, point.y);
    await page.getByRole('heading', { name: 'Nearby · 4' }).waitFor();
    assert.deepEqual(await items.allTextContents(), expected);
    // Tap the open upper-left corner. Nothing lies in the permitted radius.
    const miss = { x: dots[0].x, y: dots.at(-1).y };
    assert(dots.every(d => Math.hypot(d.x - miss.x, d.y - miss.y) > 100));
    await page.mouse.click(miss.x, miss.y);
    await page.getByRole('heading', { name: 'All trips · 28' }).waitFor();
    await page.getByRole('button', { name: 'R08' }).press('Enter');
    assert.deepEqual(await items.allTextContents(), expected);
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'R08');

    // Start just inside the first dot but away from its center so whole-pixel
    // rounding of the pointer cannot put it on either side of the box edge.
    await page.evaluate(() => window.scrollTo(0, 0));
    const from = { x: dots[0].x - 2, y: dots[0].y + 2 };
    const to = { x: dots[13].x + 8, y: dots[13].y - 12 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
    await page.getByRole('heading', { name: /^In the box/ }).waitFor();
    const inside = dots.filter(p => p.x >= from.x && p.x <= to.x && p.y <= from.y && p.y >= to.y);
    assert(inside.length > 4);
    assert.deepEqual(await items.allTextContents(), inside.map(d => d.id));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log(width, expected, inside.length, 'in box');
    await clear.click();
    assert.equal(await items.count(), 28);
    // Leave a pick on the old picture. The next resize must clear it.
    await page.getByRole('button', { name: 'R08' }).press('Enter');
    await page.getByRole('heading', { name: 'Nearby · 4' }).waitFor();
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
