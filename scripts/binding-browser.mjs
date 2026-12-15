// Load the deployed gallery, then exercise the public assistant against actual renderer marks.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { checkHome } from './binding-home.mjs';
import { checkAxes } from './binding-axes.mjs';
import { checkHistory } from './binding-history.mjs';
import { checkPages } from './history-pages.mjs';
import { checkHistoryHome } from './history-home.mjs';
import { verifyPointer } from './chart-pointer.mjs';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1180, height: 850 } });
page.setDefaultTimeout(5500);
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const cdn = 'https://cdn.jsdelivr.net/npm/highcharts@13.1.1/highcharts.js';
let loads = 0;
const chunks = new Set();
page.on('request', req => {
  if (req.url() === cdn) loads++;
  const key = new URL(req.url()).pathname.match(/\/assets\/(d3|visx|echarts|highcharts|historyPanel)-[^/]+\.js$/)?.[1];
  if (key) chunks.add(key);
});
// CI uses the original pinned package bytes, still subject to the page's integrity check.
if (new URL(process.argv[2]).protocol === 'http:') {
  await page.route(cdn, route => route.fulfill({
    path: createRequire(import.meta.url).resolve('highcharts'), contentType: 'application/javascript',
    headers: { 'access-control-allow-origin': '*' },
  }));
}
const ready = n => page.locator('#screen-status[data-count="' + n + '"]').waitFor();
const packet = () => page.locator('#packet').evaluate(node => JSON.parse(node.textContent));
const marks = {
  d3: 'svg[data-chart="d3"] rect[data-region]',
  visx: 'svg[data-chart="visx"] rect[data-region]',
  echarts: 'svg path[fill="#0d766e"]',
  highcharts: '.highcharts-series-0 .highcharts-point',
};

async function point(engine, name, index) {
  const target = page.locator('#chart ' + marks[engine]).nth(index);
  await target.evaluate(el => el.setAttribute('data-expected', 'yes'));
  await page.selectOption('#region', name);
  await verifyPointer(page, page.locator('#point'), '#chart [data-expected]', engine + ' ' + name);
  await target.evaluate(el => el.removeAttribute('data-expected'));
}

try {
  await checkHome(page, process.argv[2]);
  assert.deepEqual([...chunks], ['d3']);
  chunks.clear();
  await page.goto(process.argv[2]);
  const requested = [];
  for (const [engine, selector] of Object.entries(marks)) {
    assert.equal(loads, 0);
    if (engine !== 'd3') await page.click('[data-engine="' + engine + '"]');
    await ready(4);
    requested.push(engine);
    assert.deepEqual([...chunks], requested, 'only requested renderer chunks loaded');
    const first = await packet();
    assert.equal(first.descriptions.kind, 'full');
    assert.equal(first.measurements.kind, 'full');
    assert.deepEqual(first.measurements.marks.map(m => [m.label, m.measure]).sort(), [
      ['East', 19], ['North', 42], ['South', 23], ['Target', 40], ['West', 34],
    ]);
    assert.equal(await page.locator('#chart ' + selector).count(), 4);
    await point(engine, 'North', 3);
    await page.click('#same');
    await ready(4);
    assert.deepEqual((await packet()).descriptions.changed, []);
    assert.deepEqual((await packet()).measurements.changes, []);
    await page.click('#change');
    await ready(4);
    const edit = await packet();
    assert.deepEqual(edit.descriptions.changed, []);
    assert.deepEqual(edit.measurements.changes.map(m => [m.label, m.measure]), [['East', 27]]);
    await point(engine, 'East', 0);
    // Visibility can change independently of the chart. The old receipt cannot authorize a hidden target.
    const east = page.locator('#chart ' + selector).first();
    await east.evaluate(node => { node.style.visibility = 'hidden'; });
    await page.click('#point');
    await page.locator('#screen-status[data-pointed="0"]').waitFor();
    await east.evaluate(node => { node.style.visibility = ''; });
    await page.click('#forget');
    await ready(4);
    await page.click('#filter');
    await ready(3);
    assert.equal(await page.locator('#chart ' + selector).count(), 3);
    assert.equal(await page.locator('#region option[value="North"]').count(), 0);
    assert.deepEqual((await packet()).descriptions.changed.map(c => [c.chart.viewId, c.chart.marks]), [['sales', 3]]);
    await page.setViewportSize({ width: 390, height: 680 });
    await page.click('#same');
    await ready(3);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.locator('#point').evaluate(el => el.scrollIntoView({ block: 'center' }));
    assert.ok(await page.locator('#chart').evaluate(el => el.getBoundingClientRect().top < 0));
    await point(engine, 'West', 1);
    await page.setViewportSize({ width: 1180, height: 850 });
    await page.click('#forget');
    await ready(3);
    const full = await packet();
    assert.equal(full.descriptions.kind, 'full');
    assert.equal(full.measurements.kind, 'full');
    assert.equal(full.measurements.marks.some(mark => mark.label === 'North'), false);
    await page.click('#filter');
    await ready(4);
    await page.click('#change');
    await ready(4);
    console.log(engine, 'verified full, unchanged, edit, filter, resize, reset, hidden-mark refusal and 3 pointer targets');
  }
  await checkAxes(page, ready, packet);
  assert.equal(loads, 1);
  await checkHistory(page, ready, packet, marks, point, chunks);
  await checkPages(page, process.argv[2]);
  await checkHistoryHome(page, process.argv[2]);
  assert.deepEqual(errors, []);
} catch (error) {
  console.error(errors, await page.locator('body').innerText().then(text => text.slice(0, 500)));
  console.error(await page.evaluate(() => document.getElementById('packet')?.textContent.slice(0, 800)));
  throw error;
} finally {
  await browser.close();
}
