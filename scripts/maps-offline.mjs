// Open the portable build with no server. All fifteen diseases must work after download.
import { checkActivities } from './maps-activities.mjs';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const file = new URL('../dist/maps/index.html', import.meta.url);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 960, height: 940 } });
  page.setDefaultTimeout(6_000);
  const errors = [];
  page.on('request', r => { if (new URL(r.url()).protocol !== 'file:') errors.push(r.url()); });
  page.on('pageerror', error => errors.push(error.message));
  const button = name => page.getByRole('button', { name, exact: true });
  const step = n => page.locator('[role=slider][aria-valuenow="' + n + '"]').waitFor({ state: 'attached' });
  const count = async () => Number(await page.locator('#areas').innerText());
  const plot = page.locator('svg.vzf-map');
  const editor = page.locator('.vzf-spatial input');
  const dots = page.locator('circle[data-anchor]');
  await page.goto(file.href);
  await step(1);
  assert.equal(await count(), 51);
  assert.equal(await dots.count(), 51);
  await button('Layers').click();
  await button('Hide dots').click();
  await step(2);
  assert.equal(await dots.count(), 0);
  assert.equal(await button('Box').count(), 0);
  await page.getByRole('slider', { name: 'Step in view' }).press('ArrowLeft');
  await step(1);
  assert.equal(await dots.count(), 51);

  await button('Area filters').click();
  await button('Box').click();
  await plot.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await plot.boundingBox();
  await page.mouse.move(x + width * .28, y + height * .19);
  await page.mouse.down();
  await page.mouse.move(x + width * .63, y + height * .67, { steps: 8 });
  await page.mouse.up();
  await step(1);
  assert.equal(await count(), 51);
  await button('Apply filter').click();
  await step(2);
  const box = await count();
  assert.ok(box > 0 && box < 51);
  await button('Clear filter').click();
  await step(3);
  await button('Radius').click();
  await editor.fill('0 0 0.1');
  await button('Apply filter').click();
  await page.getByRole('alert').filter({ hasText: 'No reference dots' }).waitFor();
  await step(3);
  assert.equal(await count(), 51);
  await button('Lasso').click();
  await editor.fill('50 50, 480 50, 480 480, 50 480');
  await button('Apply filter').click();
  await step(4);
  const lasso = await count();
  assert.ok(lasso > 0 && lasso < 51);

  const disease = page.getByRole('combobox', { name: 'Disease' });
  await page.setViewportSize({ width: 320, height: 850 });
  const labels = await disease.locator('option').allTextContents();
  assert.equal(labels.length, 15);
  for (const name of labels) {
    await disease.selectOption({ label: name });
    await page.getByRole('group', { name: name + ' cases by reporting area', exact: false }).waitFor();
    await step(1);
    const areas = await count();
    assert.equal(await dots.count(), areas);
    assert.equal(await page.locator('#ranked button').count(), areas);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
  await disease.selectOption({ label: 'Pertussis' });
  await page.getByRole('group', { name: 'Pertussis cases by reporting area' }).waitFor();
  await checkActivities(page, async (n, expected) => {
    await step(n);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await count(), expected);
  }, () => {});
  assert.deepEqual(errors, []);
  console.log('Offline map passed.', { diseases: labels.length, box, lasso, externalRequests: 0 });
} finally { await browser.close(); }
