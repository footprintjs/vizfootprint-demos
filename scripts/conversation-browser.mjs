import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { server, base } from './cdc-site.mjs';

const browser = await chromium.launch();
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  for (const width of [1440, 375, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (!r.ok()) errors.push(r.url()); });
    page.setDefaultTimeout(10000);
    await page.goto('http://127.0.0.1:' + server.address().port + base + 'recipes/conversation/');
    const button = name => page.getByRole('button', { name }).first();
    const panels = page.getByRole('article');
    await page.locator('.vzf-barrect').first().waitFor();
    assert.equal(await panels.count(), 2);
    await button('Save finding').click();
    for (let i = 0; i < 3; i++) await button(/^Next/).click();
    await button('Replay last result').click();
    assert.equal(await panels.count(), 5);
    const selectors = ['.vzf-barrect', '.vzf-line-dot', 'table button', '.vzf-dot', '.vzf-histbar'];
    const counts = [];
    for (const [i, selector] of selectors.entries()) {
      const marks = panels.nth(i).locator(selector);
      await marks.first().scrollIntoViewIfNeeded();
      await marks.first().waitFor();
      counts.push(await marks.count());
    }
    assert.deepEqual(counts.slice(0, 4), [3, 3, 6, 18]);
    assert.ok(counts[4] > 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (process.env.VIZ_SCREENSHOTS) await page.screenshot({
      path: process.env.VIZ_SCREENSHOTS + '/conversation-' + width + '.png', fullPage: true,
    });
    await panels.nth(2).locator('table button').first().press('Enter');
    await page.getByText(/^Interaction on/).waitFor();
    await button('Move later').click();
    await panels.nth(1).locator('.vzf-barrect').first().waitFor();
    await button('Withdraw desk access').click();
    assert.equal(await page.getByText('Result unavailable').count(), 2);
    assert.equal(await page.locator('.vzf-barrect').count(), 0);
    await button('Restore desk access').click();
    await panels.nth(1).locator('.vzf-barrect').first().waitFor();
    await button('Dismiss').click();
    assert.equal(await panels.count(), 4);
    assert.deepEqual(errors, []);
    console.log(width, 'marks', counts, 'replay, keyboard, reorder, withdrawal, restore and dismiss passed');
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
