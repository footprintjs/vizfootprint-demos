import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: process.env.VZF_CHROME });
try {
  for (const width of [1280, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 920 } });
    const errors = [],
      workers = [];
    page.setDefaultTimeout(8500);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 160));
    });
    page.on('worker', (worker) => workers.push(new URL(worker.url()).pathname.split('/').pop()));
    const button = (name) => page.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const choose = (name, value) => page.getByRole('combobox', { name }).selectOption(value);
    const ready = async (renderer, expected, marks) => {
      if (marks) await page.locator('#counts').filter({ hasText: marks }).waitFor();
      await page.locator('[data-renderer="' + renderer + '"] svg[role="slider"]:not([aria-busy])').waitFor();
      assert.equal(await page.locator('#routes').textContent(), expected);
    };
    const inline = 'dense · inline / points · inline';
    const both = 'dense · worker / points · worker';
    const noOverflow = async () =>
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.goto(process.argv[2]);
    const auto = await page.evaluate(() => navigator.hardwareConcurrency > 1);
    const normal = inline;
    const large = auto ? 'dense · worker / points · inline' : 'dense · sliced / points · inline';
    await ready('canvas', normal);
    assert.equal(workers.length, 0);
    await choose('Samples', '150000');
    await ready('canvas', large);
    assert.equal(workers.length, Number(auto));
    await choose('Samples', '100000');
    await ready('canvas', inline);
    await noOverflow();
    await click('Pick nearest to center');
    await page.locator('[data-highlight]').first().waitFor();
    const selected = await page.locator('#selection').innerText();
    const normalPacket = await page.locator('#packet').textContent();
    // One chart changed, so a full packet is smaller than a delta with the same chart.
    const packet = JSON.parse(normalPacket);
    assert.equal(packet.kind, 'full');
    assert.equal(packet.charts.length, 1);
    assert.equal(packet.charts[0].details.highlighted, 1);
    assert.deepEqual(packet.charts[0].outline.values, [selected.split(' ')[0]]);
    await choose('Draw', 'offscreen');
    await ready('offscreen', normal);
    await page.locator('[data-highlight]').first().waitFor();
    await page.getByRole('slider').press('Enter');
    await page.getByText('Step 2 of 2', { exact: true }).waitFor();
    const keyboard = await page.locator('#selection').innerText();
    assert.notEqual(keyboard, selected);
    await click('Back');
    assert.equal(await page.locator('#selection').innerText(), selected);
    await click('Forward');
    assert.equal(await page.locator('#selection').innerText(), keyboard);
    await choose('Compute', 'worker');
    await ready('offscreen', both);
    await click('Pick nearest to center');
    assert.equal(await page.locator('#selection').innerText(), selected);
    const started = workers.filter((w) => w.startsWith('thread-')).length;
    await click('Zoom to spike');
    await ready('offscreen', both, /^581 marks · 0 missing$/);
    assert.match(await page.locator('#counts').innerText(), /· 0 missing/);
    await click('Full range');
    await ready('offscreen', both, /^581 marks · 3999 missing$/);
    assert.match(await page.locator('#counts').innerText(), /· 3999 missing/);
    assert.equal(
      workers.filter((w) => w.startsWith('thread-')).length,
      started,
      'Zoom should reuse the compute worker',
    );
    // Changing how the signal is sampled must not commit a selection.
    const counts = () => page.locator('#counts').innerText();
    const history = page.locator('.nav [aria-live]');
    const step = await history.innerText();
    const budgeted = await counts();
    await choose('Sampling', 'pixel');
    await ready('offscreen', both, /^3538 marks · 3999 missing$/);
    const columns = await counts();
    assert.equal(parseInt(budgeted, 10), 581);
    assert.equal(parseInt(columns, 10), 3538);
    assert.match(columns, /· 3999 missing/);
    assert.equal(await history.innerText(), step);
    await noOverflow();
    await choose('Sampling', 'budget');
    await ready('offscreen', both, /^581 marks · 3999 missing$/);
    assert.equal(await counts(), budgeted);
    await choose('Compute', 'sliced');
    await ready('offscreen', 'dense · sliced / points · sliced');
    assert.equal(await page.locator('#selection').innerText(), selected);
    await choose('Compute', 'inline');
    await ready('offscreen', inline);
    await page.getByRole('slider').press('Enter');
    await page.locator('[data-highlight]').first().waitFor();
    await choose('Draw', 'canvas');
    await ready('canvas', inline);
    const starts = workers.length;
    await choose('Samples', '10000');
    await ready('canvas', inline);
    await click('Test memory limits');
    await page.getByText('DuckDB unavailable. 5 bytes refused. 6 bytes admitted in memory with 1 row.').waitFor();
    assert.equal(workers.length, starts);
    await noOverflow();
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ width, auto: normal, selected, workers: workers.length, checks: 'passed' }));
    await page.close();
  }
  await staleReply(browser);
  await blockedWorker(browser);
} finally {
  await browser.close();
}

// Hold the first forced worker load while the user replays, resizes and filters.
// The second load must win without adding a history step or exposing stale marks.
async function staleReply(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.argv[2]);
  const choose = (mode) => page.getByRole('combobox', { name: 'Compute' }).selectOption(mode);
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  await choose('inline');
  await page.getByRole('slider').waitFor();
  await click('Pick nearest to center');
  await page.getByRole('slider').press('Enter');
  await page.getByText('Step 2 of 2', { exact: true }).waitFor();
  let release, finish;
  const resumed = new Promise((resolve) => {
    finish = resolve;
  });
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  const held = page.waitForRequest(/\/thread-[^/]+\.js$/);
  await page.route(
    /\/thread-[^/]+\.js$/,
    async (route) => {
      await pending;
      await route.continue();
      finish();
    },
    { times: 1 },
  );
  try {
    await choose('worker');
    await held;
    assert.equal(await page.locator('#counts').count(), 0);
    assert.equal(await page.getByRole('slider').count(), 0);
    assert.ok(await page.getByRole('button', { name: 'Pick nearest to center' }).isDisabled());
    await click('Back');
    await page.setViewportSize({ width: 390, height: 900 });
    await click('Zoom to spike');
    await page.getByRole('slider').waitFor();
  } finally {
    release();
  }
  await resumed;
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.getByText('Step 1 of 2', { exact: true }).waitFor();
  assert.match(await page.locator('#selection').innerText(), /outside/);
  assert.match(await page.locator('#counts').innerText(), /· 0 missing/);
  const current = JSON.parse(await page.locator('#picture').textContent());
  assert.equal(current.charts[0].details.highlighted, 0);
  assert.deepEqual(current.charts[0].channels.x.domain, [40000, 50000]);
  assert.deepEqual(errors, []);
  console.log('Late worker ignored across replay, resize and zoom, no extra commit.');
  await page.close();
}

// The default URL must fail before a payload moves. A later zoom stays local.
async function blockedWorker(browser) {
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  try {
    if (!(await page.evaluate(() => navigator.hardwareConcurrency > 1))) return;
    let starts = 0;
    await page.route(/\/thread-[^/]+\.js$/, async route => {
      starts++;
      await route.abort();
    });
    await page.goto(process.argv[2]);
    await page.getByRole('combobox', { name: 'Samples' }).selectOption('150000');
    await page.getByText('dense · worker / dense · sliced / points · inline', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Zoom to spike' }).click();
    await page.getByText('dense · sliced / points · inline', { exact: true }).waitFor();
    await page.getByRole('slider').press('Enter');
    await page.getByText('Step 1 of 1', { exact: true }).waitFor();
    assert.equal(starts, 1);
    console.log('Blocked worker recovered before transfer, zoom and pick passed without retry.');
  } finally {
    await page.close();
  }
}
