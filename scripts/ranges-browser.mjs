import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { verifyPointer } from './chart-pointer.mjs';

const url = process.argv[2] ?? new URL('../dist/ranges/index.html', import.meta.url).href;
const styles = ['columns', 'dumbbell', 'area', 'smooth'];
const read = page => page.locator('.context pre').evaluate(el => JSON.parse(el.textContent).measurements);
const endpoint = id => `circle[data-measure="${id}"]`;

async function check(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 880 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(7500);
  const count = n => page.locator(`#screen-status[data-count="${n}"]`).waitFor();
  const control = id => page.locator(`g[role="button"]:has(${endpoint(id)})`);
  const selected = id => control(id).and(page.locator('[aria-pressed="true"]')).waitFor();
  try {
    await page.goto(url);
    await count(10);
    await selected('Wed · low');
    const initial = await read(page);
    assert.equal(initial.kind, 'full');
    assert.equal(initial.marks.find(m => m.label === 'Fri · high')?.measure, 118);
    await control('Fri · high').press('Enter');
    for (const style of styles) {
      await page.locator(`[data-style="${style}"]`).click();
      const plot = page.locator(`svg[data-chart="${style}"]`);
      await plot.waitFor();
      await count(10);
      await selected('Fri · high');
      assert.equal(await plot.locator('[data-measure]').count(), 10);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

      const before = await read(page);
      const fridayY = () => plot.locator(endpoint('Fri · high')).evaluate(el =>
        el.getBoundingClientRect().top - el.ownerSVGElement.getBoundingClientRect().top);
      const y = await fridayY();
      await page.locator('#increase').click();
      await count(10);
      const edit = await read(page);
      assert.equal(edit.kind, 'delta', JSON.stringify(edit));
      assert.equal(edit.base, before.snapshot);
      assert.deepEqual(edit.changes.map(m => [m.label, m.measure]), [['Fri · high', 119]]);
      assert.ok(await fridayY() < y);
      await verifyPointer(page, page.locator('#point'), endpoint('Fri · high'), style);
      await selected('Fri · high');
      await page.locator('#decrease').click();
      await count(10);
      assert.deepEqual((await read(page)).changes.map(m => [m.label, m.measure]), [['Fri · high', 118]]);

      await control('Tue · low').press('Enter');
      await selected('Tue · low');
      await verifyPointer(page, page.locator('#point'), endpoint('Tue · low'), style);
      await selected('Tue · low');
      await control('Thu · high').press('Space');
      await selected('Thu · high');
      await page.locator('#missing').check();
      await count(8);
      assert.equal(await page.locator('#point').isDisabled(), true);
      assert.equal(await page.locator('#increase').isDisabled(), true);
      assert.equal(await plot.locator('g[aria-pressed="true"]').count(), 0);
      assert.equal(await plot.locator('[data-measure^="Thu · "]').count(), 0);
      if (style === 'area' || style === 'smooth') {
        const band = plot.locator('[data-range-band]');
        assert.equal(await band.count(), 1);
        const right = await band.evaluate(el => el.getBoundingClientRect().right);
        const wed = await plot.locator(endpoint('Wed · high')).boundingBox();
        assert.ok(Math.abs(right - wed.x - wed.width / 2) < 1);
      }
      await page.locator('#missing').uncheck();
      await count(10);
      await selected('Thu · high');
      assert.equal(await plot.locator('[data-measure^="Thu · "]').count(), 2);
      await control('Fri · high').press('Enter');
      await selected('Fri · high');
      console.log(width, style, 'verified both pointers, Friday edit and Thursday gap');
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch();
try {
  for (const width of [320, 1280]) await check(browser, width);
} finally {
  await browser.close();
}
