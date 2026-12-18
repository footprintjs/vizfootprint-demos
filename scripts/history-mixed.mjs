// Run after building the sibling Viz packages. No gallery server or model required.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';

const bundle = await build({
  entryPoints: ['scripts/history-mixed.jsx'], bundle: true, write: false,
  // The linked library has development peers of its own. Keep the host’s single React dispatcher.
  alias: { react: resolve('node_modules/react'), 'react-dom': resolve('node_modules/react-dom') },
  preserveSymlinks: true, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' },
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setContent('<style>section{display:inline-block;width:490px;height:300px}</style><main></main><output></output>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate(() => window.mixed.start());

  const slider = page.getByRole('slider', { name: 'Step in view' });
  const custom = page.locator('nav button');
  const nativeEast = page.locator('[aria-label^="select East"]');
  const d3West = page.locator('rect[data-region="West"]');
  const all = [['East', 19], ['West', 34]];
  const both = { native: all, d3: all };
  const east = { native: all, d3: [all[0]] };
  const west = { native: [all[1]], d3: all };

  async function check(measures, reason = '') {
    const read = await page.evaluate(() => window.mixed.read());
    const { cursor, path } = read;
    assert.equal(read.published, cursor);
    assert.deepEqual(read.measures, measures);
    assert.equal(await page.locator('output').textContent(), reason);
    assert.deepEqual(await custom.evaluateAll(nodes => nodes.map(n => n.dataset.id)), path);
    assert.equal(await page.locator('nav [aria-current="step"]').getAttribute('data-id'), cursor);
    assert.deepEqual(await slider.locator('[data-commit]').evaluateAll(nodes => nodes.map(n => n.dataset.commit)), path);
    assert.equal(await slider.locator('[data-cursor]').getAttribute('data-commit'), cursor);
    assert.equal(await slider.getAttribute('aria-valuenow'), String(path.indexOf(cursor) + 1));
    assert.deepEqual(await page.locator('rect[data-region]').evaluateAll(nodes => nodes.map(n => n.dataset.region)),
      measures.d3.map(([name]) => name));
    assert.deepEqual(await page.locator('[aria-label^="select "]').evaluateAll(nodes => nodes.map(n => n.ariaLabel)),
      measures.native.map(([name, value]) => 'select ' + name + ' (' + value + ')'));
    return read;
  }

  const first = await check(both);
  const start = first.cursor;
  assert.deepEqual(first.commits, [[start, null, 'period']]);
  await nativeEast.hover();
  await d3West.hover();
  await page.evaluate(() => { window.mixed.draw(); window.mixed.draw(); });
  assert.deepEqual(await check(both), first);

  await nativeEast.click();
  const second = await check(east);
  const oldTip = second.cursor;
  assert.deepEqual(second.commits, [...first.commits, [oldTip, start, 'native']]);
  assert.deepEqual(second.path, [start, oldTip]);

  // A stale host link reaches the session's own refusal, with its original explanation.
  await page.evaluate(() => window.mixed.seek('missing'));
  const stale = await check(east, 'no commit "missing" to seek to');
  assert.equal(stale.cursor, oldTip);
  assert.deepEqual(stale.commits, second.commits);

  // A refused move must not advance either control. Immediately repeat the same input.
  for (const back of [() => slider.press('ArrowLeft'), () => custom.first().click()]) {
    await page.evaluate(() => window.mixed.refuseNext());
    await back();
    const refused = await check(east, 'Retry this move');
    assert.equal(refused.cursor, oldTip);
    assert.deepEqual(refused.commits, second.commits);
    await back();
    const past = await check(both);
    assert.deepEqual(past.requests.slice(-2), [start, start]);
    assert.equal(past.cursor, start);
    assert.deepEqual(past.commits, second.commits);
    await slider.press('End');
    assert.equal((await check(east)).cursor, oldTip);
  }

  await custom.first().click();
  await check(both);
  await d3West.click();
  const fork = await check(west);
  assert.deepEqual(fork.commits, [...second.commits, [fork.cursor, start, 'd3']]);
  assert.deepEqual(fork.path, [start, fork.cursor]);
  await page.evaluate(id => window.mixed.seek(id), oldTip);
  const sibling = await check(east);
  assert.equal(sibling.offLane, true);
  assert.deepEqual(sibling.path, second.path);
  assert.equal(sibling.cursor, oldTip);
  await page.getByRole('button', { name: 'Return to now' }).click();
  const restored = await check(west);
  assert.equal(restored.cursor, fork.cursor);
  assert.deepEqual(restored.path, fork.path);
  assert.deepEqual(restored.commits, fork.commits);
  await page.evaluate(() => window.mixed.close());
  assert.deepEqual(errors, []);
  console.log('History verified across Viz and D3: redraw, both seek retries, sibling and current path, three commits.');
} finally {
  await browser.close();
}
