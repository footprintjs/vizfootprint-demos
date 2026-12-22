// Match the static build’s SITE_BASE when running. Only GETs for local assets may leave the page.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { base, server } from './cdc-site.mjs';

const desktop = { width: 1440, height: 920 };
const button = (within, name) => within.getByRole('button', { name, exact: true });
const preview = page => page.getByRole('region', { name: 'Chart suggestion' });
const marks = { line: '.vzf-line-dot', scatter: '.vzf-dot', bar: '.vzf-barrect', histogram: '.vzf-histbar' };

async function chart(ui, kind, count) {
  const source = kind === 'scatter' ? 'consumer' : 'auto';
  const plot = ui.locator(`[data-chart="${kind}"][data-source="${source}"]`);
  const drawn = plot.locator('svg ' + marks[kind]);
  await drawn.first().waitFor();
  if (count) assert.equal(await drawn.count(), count);
  const picture = plot.locator('svg.vzf-chart');
  await picture.scrollIntoViewIfNeeded();
  assert.ok(await picture.evaluate(node => {
    const box = node.getBoundingClientRect();
    return box.left >= 0 && box.right <= innerWidth + 1 && box.width > 150 && box.height > 80;
  }), kind + ' preview clipped');
  if (process.env.VIZ_SCREENSHOTS) {
    const page = ui.page();
    const site = new URL(page.url()).pathname.includes('nndss') ? 'cdc' : 'uae';
    await page.screenshot({ path: `${process.env.VIZ_SCREENSHOTS}/${site}-${page.viewportSize().width}-${kind}.png` });
  }
  return plot.locator('tbody tr').evaluateAll(rows =>
    rows.map(row => Array.from(row.cells, cell => cell.textContent)));
}

async function goals(page, periods, categories) {
  const ui = preview(page);
  const mode = ui.getByRole('combobox', { name: 'Trend chart' });
  assert.equal(await ui.locator('form').count(), 0, 'Live input on static Pages');
  assert.equal(await button(ui, 'Trend').getAttribute('aria-pressed'), 'true');
  assert.equal(await mode.inputValue(), 'auto');
  const initial = await chart(ui, 'line', periods);
  assert.equal(initial.length, periods);
  await mode.selectOption('scatter');
  assert.equal(await ui.getAttribute('data-intent'), 'trend');
  assert.deepEqual(await chart(ui, 'scatter', periods), initial);
  await mode.selectOption('auto');
  assert.deepEqual(await chart(ui, 'line', periods), initial);
  await button(ui, 'Compare').click();
  const values = await chart(ui, 'bar', categories > 10 ? 8 : categories);
  assert.equal(values.length, categories);
  await button(ui, 'Distribution').click();
  assert.deepEqual(await chart(ui, 'histogram'), values, 'Distribution lost categories');
  await button(ui, 'Compare').click();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  return { initial, values };
}

async function oneCategory(page) {
  const ui = preview(page);
  await ui.getByText(/^Select at least two categories/).waitFor();
  assert.equal(await ui.locator('[data-chart]').count(), 0, 'Stale chart after narrowing');
  await button(ui, 'Distribution').click();
  await ui.getByText(/^Select at least two categories/).waitFor();
  assert.equal(await ui.locator('[data-chart]').count(), 0);
  await button(ui, 'Trend').click();
}

/** A large window shows the whole dashboard. In a low one the page scrolls, and the map stays large enough to read, also with large text. */
async function room(page) {
  const { width, height } = page.viewportSize();
  const state = page.locator('[data-region="Texas"]');
  const mapIsLarge = async when => {
    const map = await page.locator('[data-region]').evaluateAll(marks => {
      const boxes = marks.map(mark => mark.getBoundingClientRect());
      return Math.max(...boxes.map(box => box.right)) - Math.min(...boxes.map(box => box.left));
    });
    assert.ok(map > 200, `The map is ${map}px wide ${when}`);
  };
  await state.waitFor();
  if (width === desktop.width) assert.equal(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 0, 'The dashboard is higher than a large window');
  await page.setViewportSize({ width, height: 640 });
  await page.reload();
  await state.waitFor();
  await mapIsLarge('in a low window');
  await page.evaluate(() => { // each text twice as large, as for a person who needs that
    const sizes = [...document.querySelectorAll('html, body *')].map(node => [node, parseFloat(getComputedStyle(node).fontSize)]);
    for (const [node, size] of sizes) node.style.fontSize = 2 * size + 'px';
  });
  await page.waitForTimeout(400); // the chart measures its frame again
  await mapIsLarge('in a low window with large text');
  await page.setViewportSize({ width, height });
  await page.reload();
}

async function cdc(page, width) {
  await room(page);
  await button(page, 'Chart ideas').click();
  const ui = preview(page);
  await ui.getByText('Pertussis · 51 reporting areas').waitFor();
  const { initial, values } = await goals(page, 86, 51);
  assert.deepEqual(initial[0], ['2025-01-04', '133']);
  assert.deepEqual(values[0], ['Ohio', '1,737']);
  assert.match(await ui.innerText(), /11,728 reported cases/);
  assert.match(await ui.innerText(), /Top 8 of 51/);
  if (width < 650) {
    await page.locator('.vzf-drawer-close').click();
    await page.locator('.vzf-cockpit-aside[aria-hidden=true]').waitFor({ state: 'attached' });
    return;
  }
  const disease = name => page.locator(`[data-chart="diseases"] .vzf-barrect[aria-label^="select ${name} ("]`);
  await disease('Giardiasis').press('Enter');
  await ui.getByText('Giardiasis · 44 reporting areas').waitFor();
  assert.match(await ui.innerText(), /Excludes 602 entries without a published count/);
  assert.equal((await chart(ui, 'bar', 8)).length, 44);
  // Texas has no reportable count for this disease in any week of the snapshot.
  await page.locator('[data-region="Texas"]').press('Enter');
  await ui.getByText(/No weekly counts for these filters/).waitFor();
  assert.equal(await ui.locator('[data-chart]').count(), 0);
  await button(ui, 'Trend').click();
  await ui.getByText(/^A trend needs at least two periods/).waitFor();
  assert.equal(await ui.locator('[data-chart]').count(), 0);
  await page.locator('[data-region="Texas"]').press('Enter');
  await ui.getByText('Giardiasis · 44 reporting areas').waitFor();
  await chart(ui, 'line', 86);
  await button(ui, 'Compare').click();
  await disease('Gonorrhea').press('Enter');
  await ui.getByText('Gonorrhea · 51 reporting areas').waitFor();
  assert.deepEqual((await chart(ui, 'bar', 8))[0], ['California', '50,827']);
  await page.locator('[data-region="California"]').press('Enter');
  await oneCategory(page);
  assert.match(await ui.innerText(), /Gonorrhea · California/);
  assert.match(await ui.innerText(), /50,827 reported cases/);
  await chart(ui, 'line', 86);
  await page.locator('[data-step=back]').click();
  await ui.getByText('Gonorrhea · 51 reporting areas').waitFor();
  await button(ui, 'Compare').click();
  assert.equal((await chart(ui, 'bar', 8)).length, 51);
}

async function uae(page, width) {
  const ui = preview(page);
  const { initial, values } = await goals(page, 5, 10);
  assert.deepEqual(initial[0], ['2020', '52,320']);
  assert.deepEqual(values[0], ['Business & law', '21,224']);
  if (width < 650) return;
  const panel = page.locator('#graduates');
  const year = panel.getByRole('slider', { name: 'Graduation year' });
  await year.press('End');
  await year.press('Enter');
  await panel.locator('.stat').filter({ hasText: '69,041 in 2024' }).waitFor();
  assert.deepEqual((await chart(ui, 'bar', 10))[0], ['Business & law', '25,543']);
  await panel.locator('.figure [data-bucket]').last().press('Enter');
  await oneCategory(page);
  const subset = await chart(ui, 'line', 5);
  assert.deepEqual(subset[0], ['2020', '21,224']);
  await button(panel, 'Clear range').click();
  await panel.locator('.rows li').nth(9).waitFor();
  assert.deepEqual(await chart(ui, 'line', 5), initial);
}

const browser = await chromium.launch();
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const site = 'http://127.0.0.1:' + server.address().port + base;
  for (const [path, exercise] of [['education/explore/', uae], ['nndss/', cdc]]) {
    for (const width of [desktop.width, 375, 320]) {
      const page = await browser.newPage({ viewport: { ...desktop, width }, reducedMotion: 'reduce' });
      const errors = [];
      page.setDefaultTimeout(12000);
      page.on('pageerror', e => errors.push(e.message));
      page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
      await page.route('**/*', route => {
        const request = route.request();
        if (request.method() === 'GET' && request.url().startsWith(site)) return route.continue();
        errors.push('Unexpected request to ' + request.url());
        return route.abort();
      });
      try {
        await page.goto(site + path);
        await exercise(page, width);
        assert.deepEqual(errors, []);
        console.log('Chart suggestions passed on ' + path + ' at ' + width + 'px');
      } catch (error) {
        console.error(path, width, errors, await page.locator('.chart-intent').allInnerTexts());
        throw error;
      } finally { await page.close(); }
    }
  }
} finally {
  await browser.close();
  server.close();
}
