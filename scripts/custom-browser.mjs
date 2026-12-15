import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { verifyPointer } from './chart-pointer.mjs';

const url = process.argv[2] ?? new URL('../dist/custom/index.html', import.meta.url).href;
const styles = ['area', 'spline', 'areaSpline', 'lollipop', 'waterfall', 'treemap', 'pie', 'donut'];
const read = page => page.locator('.context pre').evaluate(el => JSON.parse(el.textContent));

// Sample the rendered stroke independently of the curve builder. Interpolated
// points must stay between the adjacent observed values and never gain targets.
async function verifyCurve(plot, shaded) {
  const result = await plot.evaluate(svg => {
    const line = svg.querySelector('path[fill="none"]');
    const area = svg.querySelector('path:not([fill="none"])');
    const path = line.getAttribute('d');
    const dots = [...svg.querySelectorAll('[data-measure]')].map(dot => svg.createSVGPoint().matrixTransform(dot.getCTM()));
    const length = line.getTotalLength();
    let segment = 1;
    for (let i = 0; i <= 256; i++) {
      const { x, y } = line.getPointAtLength(length * i / 256);
      if (x > dots[segment].x && segment < dots.length - 1) segment++;
      const a = dots[segment - 1], b = dots[segment];
      if (y < Math.min(a.y, b.y) - .01 || y > Math.max(a.y, b.y) + .01) throw Error('Curve overshot the data');
    }
    return {
      segments: path.split('C').length - 1, targets: svg.querySelectorAll('[role="button"]').length,
      shaded: !area ? false : area.getAttribute('d') === path + ' V270 H40 Z' ? true : 'unexpected fill',
    };
  });
  assert.deepEqual(result, { segments: 4, targets: 5, shaded });
}

async function check(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 880 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(7500);
  try {
    await page.goto(url);
    await page.locator('#point:enabled').waitFor();
    assert.equal(await page.locator('h1').innerText(), 'One week, eight views');
    assert.deepEqual(await page.locator('nav [data-style]').evaluateAll(items => items.map(el => el.dataset.style)), styles);
    if (width === 320) {
      const rows = await page.locator('nav [data-style]').evaluateAll(items => items.map(el => el.offsetTop));
      assert.equal(new Set(rows).size, 2);
    }
    await page.locator('g[role="button"]:has([data-measure="Tue"])').press('Enter');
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
      assert.equal(await plot.locator('[data-measure]').count(), 5);
      const anchor = plot.locator('[aria-pressed="true"] [data-measure="Tue"]');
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
      await verifyPointer(page, page.locator('#point'), '[data-measure="Tue"]', style);
      assert.equal(await page.locator('[data-select="Tue"]').getAttribute('aria-pressed'), 'true');
      if (style === 'spline' || style === 'areaSpline') {
        await verifyCurve(plot, style === 'areaSpline');
        await plot.locator('g:has(> [data-measure="Wed"])').press('Space');
        await page.locator('[data-select="Wed"][aria-pressed="true"]').waitFor();
        await plot.locator('g:has(> [data-measure="Tue"])').press('Enter');
        await page.locator('[data-select="Tue"][aria-pressed="true"]').waitFor();
      }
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
