// Exercise the shipped Pages assets from a nested path. Only the local server is reachable.
import assert from 'node:assert/strict';
import { checkActivities } from './maps-activities.mjs';
import { chromium } from 'playwright-core';
import { base, server } from './cdc-site.mjs';

const browser = await chromium.launch();

async function check(site, width) {
  const page = await browser.newPage({ viewport: { width, height: 975 }, hasTouch: width === 375 });
  const errors = [], chunks = [];
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url() + ' ' + r.status()); });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== site.origin) {
      errors.push('Outside request ' + url.origin);
      return route.abort();
    }
    if (/\/MapExamples-[^/]+\.js$/.test(url.pathname)) chunks.push(url.pathname);
    return route.continue();
  });

  const shot = name => process.env.VIZ_SCREENSHOTS && page.screenshot({
    path: process.env.VIZ_SCREENSHOTS + '/maps-' + width + '-' + name + '.png', fullPage: true,
  });
  const button = name => page.getByRole('button', { name, exact: true });
  const rail = page.getByRole('slider', { name: 'Step in view' });
  const nav = page.locator('nav[aria-label="Map examples"]');
  const plot = page.locator('svg.vzf-map');
  const picked = page.locator('[data-picked]');
  const context = page.locator('[data-context]');
  async function example(key) {
    await nav.locator('[data-example="' + key + '"]').click();
    assert.equal(new URL(page.url()).searchParams.get('example'), key);
  }
  async function state(step, areas) {
    await page.locator('[role=slider][aria-valuenow="' + step + '"]').first().waitFor({ state: 'attached' });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(Number(await rail.getAttribute('aria-valuenow')), step);
    const count = Number(await page.locator('#areas').innerText());
    if (areas !== undefined) assert.equal(count, areas);
    assert.equal(await page.locator('#ranked button').count(), count);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    return count;
  }

  try {
    if (width === 1260) {
      await page.goto(new URL('nndss/', site).href);
      await page.locator('[data-region=Ohio]').first().waitFor();
      await page.goto(site.href);
      assert.deepEqual(chunks, []);
      await page.getByRole('link', { name: 'Map examples', exact: true }).click();
      await page.waitForURL(new URL('nndss/?example=counts', site).href);
    } else {
      await page.goto(new URL('nndss/?example=layers', site).href);
      await example('counts');
    }
    await context.filter({ hasText: 'Full view' }).waitFor();
    await state(1, 51);
    assert.equal(await nav.locator('button[data-example]').count(), 9);
    assert.equal(await page.locator('#total').innerText(), '11,728');
    assert.match(await page.locator('#ranked button').first().innerText(), /Ohio[\s\S]*1,737/);
    await shot('counts');
    await example('picks');
    const ohio = plot.locator('[data-region=Ohio]');
    const california = plot.locator('[data-region=California]');
    await ohio.hover();
    await state(1, 51);
    await ohio.press('Enter');
    await state(2, 51);
    assert.equal(await picked.innerText(), 'Ohio');
    await california.press('Shift+Enter');
    await state(3, 51);
    assert.match(await picked.innerText(), /California/);
    assert.match(await picked.innerText(), /Ohio/);
    assert.match(await page.locator('.map-instruction b').innerText(), /2 selected · 2,509 cases/);
    await california.press('Shift+Enter');
    await example('layers');
    await state(4, 51);
    assert.equal(await picked.innerText(), 'Ohio');
    await example('zoom');
    await button('Zoom to selection').click();
    await state(5, 51);
    assert.equal(await context.innerText(), 'Map');
    const zoomed = await plot.locator('[data-region]').count();
    assert.ok(zoomed > 0 && zoomed < 51);
    await example('filter');
    await button('Filter to view').click();
    await state(5, 51);
    await button('Apply filter').click();
    const filtered = await state(6);
    assert.ok(filtered > 0 && filtered < 51);
    await shot('filtered');
    await button('Fit map').click();
    await state(7, filtered);
    await rail.press('ArrowLeft');
    await state(6, filtered);
    assert.equal(await plot.locator('[data-region]').count(), zoomed);
    await rail.press('ArrowLeft');
    await state(5, 51);
    await rail.press('End');
    await state(7, filtered);
    await button('Check again').click();
    await context.filter({ hasText: 'No change' }).waitFor();
    await button('Clear filter').click();
    await state(8, 51);
    await example('engine');
    const route = result => page.locator('.geo-engine output').filter({ hasText: result }).waitFor();
    await route('In memory');
    await button('90,300 rows · 128 MiB').click();
    await route('DuckDB-WASM');
    await button('1M rows').click();
    await route('DuckDB-WASM');
    const wasm = page.getByLabel('DuckDB-WASM available');
    await wasm.uncheck();
    await route('Host server');
    await wasm.check();
    await route('DuckDB-WASM');
    await button('Unknown size').click();
    await route('Host server');
    await state(8, 51);
    await shot('engine');
    await example('counts');
    await page.getByLabel('Disease', { exact: true }).selectOption({ label: 'Giardiasis' });
    await state(1, 44);
    assert.ok(await button('Clear picks').isDisabled());
    await example('picks');
    const missing = page.locator('[data-region][aria-label*="no measurement"]');
    assert.equal(await missing.count(), 7);
    await missing.first().press('Enter');
    await state(2, 44);
    assert.match(await page.locator('.map-instruction b').innerText(), /1 without a measurement/);
    await example('replay');
    assert.ok(await button('Save finding').isDisabled(), 'missing value');
    await page.getByLabel('Disease', { exact: true }).selectOption({ label: 'Pertussis' });
    await state(1, 51);
    await checkActivities(page, state, shot);
    assert.equal(chunks.length, 1);
    assert.deepEqual(errors, []);
    console.log(width, 'px passed. Filtered areas', filtered, 'lazy asset', chunks[0]);
  } catch (error) {
    console.error(width, page.url(), errors, (await page.locator('body').innerText()).slice(0, 960));
    await shot('failure');
    throw error;
  } finally { await page.close(); }
}

try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const site = new URL(base, 'http://127.0.0.1:' + server.address().port);
  for (const width of [1260, 375]) await check(site, width);
} finally {
  server.closeAllConnections();
  server.close();
  await browser.close();
}
