import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { base, server } from './cdc-site.mjs';

const browser = await chromium.launch();
const errors = [];
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const site = new URL(base, 'http://127.0.0.1:' + server.address().port);
  for (const width of [1280, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 840 } });
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === site.origin && url.pathname.startsWith(base)) return route.continue();
      errors.push('Unexpected external request to ' + url.origin);
      return route.abort();
    });
    await page.goto(site.href);
    const open = page.getByRole('link', { name: /Open UAE dashboard/ });
    await open.waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await open.click();
    const click = name => page.getByRole('button', { name, exact: true }).click();
    await click('Map');
    await click('Open full map');
    const step = n => page.locator('[data-map-cursor="s' + n + '"]').waitFor();
    const paths = () => page.locator('.vzf-geo [data-region]').evaluateAll(nodes => nodes.map(n => n.getAttribute('d')));
    await step(1);
    const original = await paths();
    assert.equal(original.length, 7);
    await page.locator('.geo-card [data-region="Dubai"]').press('Enter');
    await step(2);
    await page.locator('.geo-card [data-region="Sharjah"]').press('Shift+Enter');
    await step(3);
    assert.equal(await page.locator('.geo-directory li').count(), 62);
    await click('Zoom to selection');
    await step(4);
    const zoom = await paths();
    assert.notDeepEqual(zoom, original);
    await click('Back');
    await step(3);
    assert.deepEqual(await paths(), original);
    await click('Forward');
    await step(4);
    assert.deepEqual(await paths(), zoom);
    assert.equal(await page.locator('.geo-directory li').count(), 62);
    await page.goto(site.href);
    await page.getByRole('link', { name: 'Year, group and map filters' }).click();
    await page.locator('svg.vzf-map').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    console.log(width, 'UAE gallery, two picks, zoom, replay and companion passed.');
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
