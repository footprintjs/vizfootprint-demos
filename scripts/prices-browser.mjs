// Exercise the same packaged components and screen tools used by the gallery.
import assert from 'node:assert/strict';
import { verifyPointer } from './chart-pointer.mjs';
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? new URL('../dist/prices/index.html', import.meta.url).href;
const read = page => page.locator('details.context pre').evaluate(el => JSON.parse(el.textContent).measurements);
const count = (page, n) => page.locator('#screen-status[data-count="' + n + '"]').waitFor();
const selected = page => page.locator('#period').inputValue();

async function point(page, id, amount) {
  const day = await selected(page);
  const target = id.endsWith('-rule') ? '[data-vzf-reference="' + id + '"] [data-vzf-reference-anchor]' :
    '[data-period="' + day + '"] [data-field="' + id + '"]';
  const button = page.locator('[data-point="' + id + '"]');
  const name = await button.getAttribute('aria-label');
  assert.ok(name.includes(', ' + amount + ' '), name);
  await verifyPointer(page, button, target, name);
  assert.equal(await selected(page), day);
}

async function check(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 840 } });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(url);
    await count(page, 22);
    const original = await read(page);
    assert.equal(original.kind, 'full');
    assert.equal(await selected(page), 'Fri');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    for (const [key, value] of Object.entries({ open: 100, high: 118, low: 97, close: 115, 'period-rule': 5, 'price-rule': 104 }))
      await point(page, key, value);

    await page.locator('#increase').click();
    await count(page, 22);
    const edit = await read(page);
    assert.equal(edit.kind, 'delta');
    assert.equal(edit.base, original.snapshot);
    assert.deepEqual(edit.changes.map(m => [m.label, m.measure]), [['Fri · close', 116], ['Mean close', 104.2]]);
    await point(page, 'price-rule', 104.2);
    await point(page, 'close', 116);
    await page.locator('#decrease').click();
    await count(page, 22);
    await page.locator('#guide').selectOption('fixed');
    await count(page, 22);
    await point(page, 'price-rule', 112);
    await page.locator('[data-period="Wed"]').press('Enter');
    await count(page, 22);
    assert.equal(await selected(page), 'Wed');
    await point(page, 'open', 102);
    await point(page, 'close', 102);
    await page.locator('#guide').selectOption('median');
    await count(page, 22);
    await point(page, 'price-rule', 102);
    await page.locator('#missing').check();
    await count(page, 18);
    assert.equal(await page.locator('[data-period="Thu"]').count(), 0);
    await page.locator('#period').selectOption('Thu');
    await count(page, 18);
    assert.equal(await page.locator('.prices button:disabled').count(), 4);
    await point(page, 'price-rule', 103.5);
    await page.locator('#reset').click();
    await count(page, 22);
    assert.equal(await selected(page), 'Fri');
    // An unavailable chart must retire the previous picture and its action buttons.
    const plot = page.locator('.plot');
    for (const size of ['0px', '180px']) {
      await plot.evaluate((el, size) => el.style.width = size, size);
      await page.locator('#screen-status').filter({ hasText: 'unavailable' }).waitFor();
      assert.equal(await page.locator('[data-point]:disabled').count(), 6);
      assert.equal(await page.locator('details.context pre').textContent(), '');
      await plot.evaluate(el => el.style.removeProperty('width'));
      await count(page, 22);
    }
    assert.deepEqual(errors, []);
    console.log(width, 'px passed, 13 pointers, edits and missing-period checks', edit.changes.map(m => m.measure));
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch();
try {
  for (const width of [375, 1280, 320]) await check(browser, width);
} finally {
  await browser.close();
}
