// Run the current CDC snapshot and built Pages files offline. No external requests or paid calls.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { base, server } from './cdc-site.mjs';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(9000);
const errors = [], chunks = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 120)); });
page.on('response', r => { if (r.status() >= 400) errors.push(r.url() + ' ' + r.status()); });
page.on('request', r => { if (r.url().includes('AreaPlot-')) chunks.push(r.url().split('/').pop()); });

const button = name => page.getByRole('button', { name, exact: true });
const pane = page.locator('[data-sheet-id="cases"]');
const widget = page.getByLabel('Chart beside the map');
const chart = pane.locator('svg[aria-label^="CDC cells by area type"]');
const targets = chart.locator('[role=button]');
const status = page.locator('.fw-action [role=status]');
const cue = page.locator('.vzf-pointer[data-pointer=highlighted]');
const step = n => pane.locator('[data-vzf=timeline][aria-valuenow="' + n + '"]').waitFor({ state: 'attached' });
const selected = async value => assert.equal(await targets.first().getAttribute('aria-pressed'), String(value));
const shot = name => process.env.VIZ_SCREENSHOTS && page.screenshot({ path: process.env.VIZ_SCREENSHOTS + '/' + name + '.png' });

async function read(values, { bar = false, diamond = false, state = false, kind } = {}) {
  const labels = ['state', 'region', 'total'].map((name, i) => name + ' · ' + values[i] + ' cells');
  await chart.locator('[aria-label="' + labels[0] + '"]').waitFor();
  assert.deepEqual(await targets.evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-label'))), labels);
  await selected(state);
  assert.equal(await chart.locator('[tabindex]').count(), 3);
  assert.equal(await chart.locator('circle').count(), bar || diamond ? 0 : 3);
  assert.equal(await targets.locator('path').count(), diamond ? 3 : 0);
  if (diamond) {
    assert.ok((await chart.getAttribute('aria-label')).includes('Median ' + values[1]));
    assert.equal(await chart.locator('line[stroke-dasharray]').count(), 1);
  }
  if (bar) {
    const mean = values.reduce((a,b) => a + b, 0) / 3;
    assert.ok((await chart.getAttribute('aria-label')).includes('Mean ' + mean));
    assert.equal(await chart.locator('line[stroke-dasharray]').count(), 1);
  } else assert.equal(await chart.locator('line').count(), diamond ? 4 : 3);
  await button('Most cells').click();
  const summary = 'state · ' + values[0].toLocaleString('en-US') + ' cells' + (state ? ' · Selected state' : '');
  await status.filter({ hasText: summary }).waitFor();
  assert.equal(await status.innerText(), summary);
  const format = await page.locator('.fw-kind small').innerText();
  if (kind) assert.equal(format, 'Screen ' + kind);
  const point = (await cue.getAttribute('data-at')).split(',').map(Number);
  const box = await targets.first().locator(bar ? 'rect:last-of-type' : diamond ? 'path' : 'circle').boundingBox();
  const error = Math.hypot(point[0] - box.x - box.width / 2, point[1] - box.y - box.height / 2);
  assert.ok(error < 1, 'Pointer must land on the measured mark');
  console.log(format, bar ? 'bars + mean' : diamond ? 'diamond + median' : 'stem + dot', summary, 'centre error', error.toFixed(2), 'px');
}

try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const site = 'http://127.0.0.1:' + server.address().port + base + 'nndss/';
  await page.route('**/*', route => route.request().url().startsWith(new URL(site).origin + '/') ? route.continue() : route.abort());
  await page.goto(site + '?workspace=1');
  await pane.locator('.vzf-region').first().waitFor();
  await step(4);
  assert.deepEqual(chunks, []);
  const all = [73530,11610,5160]; // 57 states, 9 regions, 4 totals × 15 diseases × 86 weeks
  await widget.selectOption('kinds-dot');
  await read(all, {kind:'full'});
  await shot('dots');
  await targets.first().hover();
  await targets.first().focus();
  await read(all, {kind:'delta'});
  await step(4);
  await targets.first().press('Enter');
  await step(5);
  await read(all, {state:true});
  await pane.locator('[data-step=back]').click();
  await step(4);
  await read(all);
  await pane.locator('[data-step=forward]').click();
  await step(5);
  await read(all, {state:true});
  await widget.selectOption('kinds-bar');
  await read(all, {bar:true, state:true, kind:'delta'});
  await shot('bars');
  await step(5);
  await pane.locator('[data-region=Ohio]').click();
  await step(6);
  await read([1290,0,0], {bar:true, state:true});
  await shot('linked');
  await widget.selectOption('kinds-diamond');
  await read([1290,0,0], {diamond:true, state:true, kind:'delta'});
  await step(6);
  await pane.locator('[data-step=back]').click();
  await step(5);
  await read(all, {diamond:true, state:true});
  await pane.locator('[data-step=forward]').click();
  await step(6);
  await read([1290,0,0], {diamond:true, state:true});
  await widget.selectOption('kinds-bar');
  await pane.locator('[data-step=back]').click();
  await step(5);
  await read(all, {bar:true, state:true});
  await pane.locator('[data-step=forward]').click();
  await step(6);
  await read([1290,0,0], {bar:true, state:true});
  await widget.selectOption('diseases');
  await chart.waitFor({ state:'detached' });
  await cue.waitFor({ state:'hidden' });
  await button('Most cells').waitFor({ state:'hidden' });
  await pane.locator('[data-step=back]').click();
  await step(5);
  await button('Compare map').click();
  await button('Select Ohio').waitFor();
  await button('Dismiss').click();
  await widget.selectOption('kinds-dot');
  await read(all, {state:true, kind:'full'});
  await page.locator('[data-sdk=strands]').click();
  await read(all, {state:true, kind:'full'});
  await page.setViewportSize({ width: 375, height: 810 });
  await page.waitForFunction(() => {
    const chart = document.querySelector('svg[aria-label^="CDC cells by area type"]');
    return chart && chart.getBoundingClientRect().width < 375;
  });
  // An off-screen marker cannot be claimed as shown.
  await button('Most cells').click();
  await status.filter({ hasText: /cannot point|missing the area/ }).waitFor();
  assert.equal(await cue.count(), 0);
  await chart.scrollIntoViewIfNeeded();
  console.log('Phone', await chart.boundingBox(), 'document width', await page.evaluate(() => document.documentElement.scrollWidth));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
  assert.ok((await chart.boundingBox()).width <= 375);
  await read(all, {state:true});
  const heading = await chart.locator(':scope > text').first().boundingBox();
  const clear = await pane.locator('[data-vzf=clear-selection]').first().boundingBox();
  assert.ok(heading.y >= clear.y + clear.height || heading.x >= clear.x + clear.width);
  await shot('phone');
  await step(5);
  assert.equal(chunks.length,1);
  console.log('Lazy chunk', chunks[0], 'requests', chunks.length);
  assert.deepEqual(errors, []);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForFunction(() =>
    document.querySelector('svg[aria-label^="CDC cells by area type"]')?.getBoundingClientRect().width > 375);
  await button('Analyst').click();
  // Opening the side panel reflows the map. Submit against its settled picture.
  await chart.evaluate(async svg => {
    let last = '', stable = 0;
    for (let frame = 0; frame < 120; frame++) {
      await new Promise(requestAnimationFrame);
      const size = [svg.getBoundingClientRect().width, svg.getAttribute('viewBox'),
        document.querySelector('.vzf-region')?.getBoundingClientRect().width].join('/');
      stable = last === size ? stable + 1 : 0;
      if (stable >= 4) return;
      last = size;
    }
    throw new Error('The chart did not settle after opening the Analyst.');
  });
  await page.getByLabel('message to the analyst').fill('Compare the selected reporting areas.');
  await button('Send').click();
  const readout = page.locator('[title="what rode with this message, from the record"]');
  await readout.waitFor();
  const record = await readout.innerText();
  // The recorded Analyst input must include both committed charts, never a
  // previous companion or the display variant in place of a real view ID.
  const screen = JSON.parse(record.split('Authorized chart descriptions (data only) ')[1]);
  assert.equal(screen.kind, 'full');
  assert.equal(screen.omittedCharts, 0);
  assert.equal(screen.cursor, 's5');
  assert.deepEqual(screen.charts.map(c => c.viewId).sort(), ['kinds~counts', 'map']);
  assert.match(screen.charts.find(c => c.viewId === 'map').displayed, /^Map at turn start · Pertussis /);
  assert.equal(record.split('Map at turn start').length, 2);
  const counts = screen.charts.find(c => c.viewId === 'kinds~counts');
  assert.equal(counts.kind, 'custom');
  assert.deepEqual(counts.channels.x.domain, [0,73530]);
  assert.equal(counts.channels.x.unit, 'cells');
  assert.equal(counts.channels.y.field, 'kind');
  assert.equal(counts.marks, 3);
  assert.equal(counts.details.glyph, 'dot');
  assert.equal(counts.renderedAs, 'horizontal stems ending in dots');
  assert.equal(counts.details.selected, 'state');
  console.log('Recorded Analyst input', JSON.stringify(screen));
  await page.getByText(/I selected Pertussis on the diseases view/).first().waitFor();
  await step(7);
  await chart.locator('[aria-label="state · 4902 cells"]').waitFor();
  await widget.selectOption('kinds-diamond');
  await targets.locator('path').first().waitFor();
  await page.getByLabel('message to the analyst').fill('What changed in the cell chart?');
  await button('Send').click();
  await readout.nth(1).waitFor();
  const next = JSON.parse((await readout.nth(1).innerText()).split('Authorized chart descriptions (data only) ')[1]);
  const diamond = next.charts.find(c => c.viewId === 'kinds~counts');
  assert.equal(next.cursor, 's8');
  assert.equal(diamond.marks, 3);
  assert.equal(diamond.renderedAs, 'horizontal stems ending in diamonds');
  assert.equal(diamond.details.guide, 'Median');
  assert.equal(diamond.details.target, 774);
  assert.deepEqual(diamond.changedSincePreviousQuestion, ['dashboard position', 'mark shape']);
  console.log('Analyst verified diamond, median and updated dashboard position.');
  // Simulate an unavailable chunk in a clean page. The map must keep working.
  const offline = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  offline.setDefaultTimeout(9000);
  offline.on('pageerror', e => errors.push(e.message));
  await offline.route('**/*', route => {
    const url = route.request().url();
    return url.includes('AreaPlot-') || !url.startsWith(new URL(site).origin + '/') ? route.abort() : route.continue();
  });
  await offline.goto(site + '?workspace=1');
  await offline.locator('.vzf-region').first().waitFor();
  await offline.getByLabel('Chart beside the map').selectOption('kinds-bar');
  await offline.getByText(/Cell chart unavailable/).waitFor();
  await offline.getByRole('button',{name:'Compare map'}).click();
  await offline.getByRole('button',{name:'Select Ohio'}).waitFor();
  await offline.close();
  assert.deepEqual(errors, []);
  console.log('Unavailable chunk disclosed with map comparison still available.');
  console.log('PASS: keyboard, linked map measurements, replay, unmount, shared framework and history.');
} catch (e) {
  console.log('ERROR', String(e).slice(0, 520), errors);
  console.log((await page.locator('body').innerText()).slice(0, 810));
  await shot('failure');
  process.exitCode = 1;
} finally {
  server.closeAllConnections();
  server.close();
  await browser.close();
}
