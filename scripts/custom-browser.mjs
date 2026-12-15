import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { verifyPointer } from './chart-pointer.mjs';

const url = process.argv[2] ?? new URL('../dist/custom/index.html', import.meta.url).href;
const styles = ['area', 'lollipop', 'waterfall', 'treemap', 'pie', 'donut'];
const read = page => page.locator('.context pre').evaluate(el => JSON.parse(el.textContent));

async function check(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 880 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(7500);
  try {
    await page.goto(url);
    await page.locator('#point:enabled').waitFor();
    await page.locator('g[role="button"]:has([data-day="Tue"])').press('Enter');
    await page.locator('[data-select="Tue"][aria-pressed="true"]').waitFor();
    for (const [i, style] of styles.entries()) {
      await page.locator('[data-style="' + style + '"]').click();
      const plot = page.locator('[data-chart="' + style + '"]');
      await plot.waitFor();
      await page.locator('#screen-status[data-count="5"]').waitFor();
      const state = await read(page);
      const description = state.description;
      if (i > 0) {
        const chart = description.kind === 'full' ? description.charts[0] : description.changed[0]?.chart;
        assert.equal(chart?.details.glyph, style, JSON.stringify(description));
        assert.equal(chart.selections[0].value, 'Tue');
      }
      assert.equal(await plot.locator('[data-day]').count(), 5);
      const anchor = plot.locator('[aria-pressed="true"] [data-day="Tue"]');
      await anchor.waitFor();
      const box = await anchor.boundingBox();
      await page.locator('#increase').click();
      await page.locator('#point:enabled').waitFor();
      const { measurements: changed } = await read(page);
      assert.equal(changed.kind, 'delta', JSON.stringify(changed));
      assert.equal(changed.base, state.measurements.snapshot);
      assert.deepEqual(changed.changes.map(m => [m.label, m.measure]), [['Tue', 53 + i]]);
      assert.notDeepEqual(await anchor.boundingBox(), box);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await verifyPointer(page, page.locator('#point'), '[data-day="Tue"]', style);
      assert.equal(await page.locator('[data-select="Tue"]').getAttribute('aria-pressed'), 'true');
      console.log(width, style, 'verified one changed measurement and pointer', changed.changes[0].measure);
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
