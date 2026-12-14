// Run after building the Pages site, with Playwright Chromium already installed.
// The SDKs run their guided tools in the browser. No model or API key is involved.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const base = '/vizfootprint-demos/';
const root = fileURLToPath(new URL('../dist/site/', import.meta.url));
const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.csv': 'text/csv', '.json': 'application/json', '.svg': 'image/svg+xml',
};
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://127.0.0.1').pathname;
    const file = resolve(root, path.slice(base.length) + (path.endsWith('/') ? 'index.html' : ''));
    if (!path.startsWith(base) || !file.startsWith(root)) throw Error('Outside the Pages build');
    const bytes = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' }).end(bytes);
  } catch { res.writeHead(404).end(); }
});

const sdks = ['strands', 'langchain', 'langgraph', 'mistral'];
async function observe(page, origin) {
  const assets = new Set();
  const errors = [];
  const loaded = new Set();
  page.setDefaultTimeout(15000);
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('response', res => {
    const path = new URL(res.url()).pathname;
    if (res.status() >= 400) errors.push(`${res.status()} ${path}`);
    const chunk = /\/frameworks\/chunks\/(\w+)-[^/]+\.mjs$/.exec(path);
    if (chunk) loaded.add(chunk[1]);
  });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.pathname.includes('/frameworks/')) assets.add(url.pathname);
    if (url.origin === origin) return route.continue();
    errors.push('External request to ' + url.origin);
    return route.abort();
  });
  return { errors, loaded, assets };
}

// Measure the chart marks, not the framework tab. The leading map region and
// the last legend swatch should both paint the top of the sequential scale.
async function readTheme(page) {
  return page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    const map = document.querySelector('svg.vzf-map');
    const leader = map.querySelector('path[data-region="California"]');
    const ramp = [...map.querySelectorAll('.vzf-map-legend .vzf-map-swatch')];
    const bars = [...document.querySelectorAll('[data-chart="diseases"] .vzf-barrect')];
    const selected = bars.find(b => b.matches('[aria-pressed="true"]'));
    const color = (element, name) => {
      // Normalize the token's CSS spelling to the browser's computed rgb().
      const probe = document.createElement('span');
      probe.style.color = getComputedStyle(element).getPropertyValue(name).trim();
      return probe.style.color;
    };
    const marks = nodes => Array.from(nodes, el => [
      el.getAttribute('aria-label'), el.getAttribute('aria-pressed'),
      ...['x', 'y', 'width', 'height', 'd'].map(key => el.getAttribute(key)),
    ]);
    return {
      map: getComputedStyle(leader).fill,
      swatch: getComputedStyle(ramp[4]).fill,
      top: color(ramp[4], '--vzf-seq-5'),
      bar: getComputedStyle(selected).fill,
      brand: color(selected, '--vzf-brand'),
      state: {
        regions: marks(map.querySelectorAll('path[data-region]')),
        legend: marks(ramp), bars: marks(bars),
        timeline: [...document.querySelectorAll('[data-vzf=timeline] [data-commit]')]
          .map(n => [n.dataset.commit, n.dataset.writer, n.dataset.cursor]),
        historyLength: window.history.length,
      },
    };
  });
}

async function themes(page, origin) {
  const { errors, assets } = await observe(page, origin);
  const toolbar = page.locator('.framework');
  const group = toolbar.getByRole('group', { name: 'Tool framework' });
  const tab = id => group.locator(`button[data-sdk="${id}"]`);
  const picker = toolbar.locator('select[aria-label="Chart beside the map"]')
    .and(toolbar.getByRole('combobox', { name: 'Chart beside the map' }));
  const bar = page.locator('.vzf-barrect[aria-label^="select Gonorrhea ("]');
  const comparison = toolbar.getByRole('button', { name: 'Compare map', exact: true });
  const point = page.locator('[data-region="Ohio"][data-sdk-point]');

  await page.goto(origin + base + 'nndss/');
  await toolbar.getByRole('status').filter({ hasText: 'Pertussis' }).waitFor();
  assert.equal(await tab('native').getAttribute('aria-pressed'), 'true');
  await comparison.click();
  await point.waitFor();
  assert.deepEqual([...assets], [], 'Native comparison fetched an optional SDK');
  assert.equal(await tab('native').innerText(), 'AgentFootprintJS (native)');
  assert.equal(await page.locator('[name="cdc-local-model"]').count(), 0);
  await bar.click();
  await point.waitFor({ state: 'detached' });
  await page.locator('[data-region="California"][aria-label="California · 50827 cases"]').waitFor();
  await page.mouse.move(0, 0);
  const first = await readTheme(page);
  assert.equal(first.state.legend.length, 5);
  assert.equal(first.state.timeline.at(-1)?.[1], 'person');
  assert.equal(first.state.timeline.at(-1)?.[2], 'true');
  const palette = new Map();
  for (const id of ['native', ...sdks, 'native']) {
    if (palette.size) await tab(id).press('Enter');
    assert.equal(await group.locator('[aria-pressed="true"]').getAttribute('data-sdk'), id);
    assert.equal(new URL(page.url()).searchParams.get('sdk') ?? 'native', id);
    assert.equal(await bar.getAttribute('aria-pressed'), 'true');
    const { map, swatch, top, bar: fill, brand, state } = await readTheme(page);
    assert.deepEqual(state, first.state, id + ' changed chart geometry, selection or history');
    assert.ok(top && brand, id + ' lacks resolved theme colors');
    assert.equal(map, top, id + ' map leader does not use --vzf-seq-5');
    assert.equal(swatch, map, id + ' map and legend disagree');
    assert.equal(fill, brand, id + ' bar does not use its theme');
    if (palette.has(id)) assert.deepEqual([map, fill], palette.get(id));
    palette.set(id, [map, fill]);
  }
  for (const channel of [0, 1]) assert.equal(new Set([...palette.values()].map(p => p[channel])).size, 5);

  // Exercise the real chart picker while the disease selection is on the timeline.
  async function checkViewport(width) {
    const overflow = await page.evaluate(() =>
      Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) - innerWidth);
    assert.ok(overflow <= 0, `${width}px page overflows by ${overflow}px`);
    const box = await picker.boundingBox();
    assert.ok(box && box.width > 0 && box.x >= 0 && box.x + box.width <= width, 'Chart selector clipped');
  }
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await picker.waitFor();
    await tab('langgraph').press('Enter');
    await picker.selectOption('weeks');
    await page.locator('[data-chart="weeks"] .vzf-line-dot').first().waitFor();
    await bar.waitFor({ state: 'detached' });
    await checkViewport(width);
    assert.equal(await page.locator('path[data-region="California"]').getAttribute('aria-label'), 'California · 50827 cases');
    await picker.selectOption('diseases');
    await bar.waitFor();
    await tab('native').press('Enter');
    assert.equal(await bar.getAttribute('aria-pressed'), 'true');
    await checkViewport(width);
  }
  await page.setViewportSize({ width: 1440, height: 940 });
  const restored = await readTheme(page);
  assert.deepEqual(restored.state.timeline, first.state.timeline);
  assert.equal(restored.state.historyLength, first.state.historyLength);
  assert.deepEqual(errors, []);
  await toolbar.getByRole('button', { name: 'Analyst', exact: true }).click();
  await page.getByRole('link', { name: 'run the local Claude connector' }).waitFor();
  assert.equal(await page.locator('input[type=password]').count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Enable live Claude Haiku' }).count(), 0);
  assert.deepEqual(errors, []);
  console.log('PASS native compare with zero optional SDK assets · themes · 390/320 chart picker and history', Object.fromEntries(palette));
}

async function exercise(page, origin, sdk, next) {
  const { errors, loaded } = await observe(page, origin);
  const toolbar = page.locator('.framework');
  const press = name => toolbar.getByRole('button', { name, exact: true }).click();
  const status = text => toolbar.getByRole('status').filter({ hasText: text }).waitFor();
  const active = id => toolbar.locator(`[data-sdk="${id}"][aria-pressed=true]`).waitFor();
  const region = name => page.locator(`path[data-region="${name}"]`);
  const bar = page.locator('.vzf-barrect[aria-label^="select Gonorrhea ("]');
  const dots = page.locator('[data-vzf=timeline] [data-commit]');
  const history = () => dots.evaluateAll(nodes => nodes.map(n => [n.dataset.commit, n.dataset.writer]));
  const points = page.locator('[data-sdk-point]');

  await page.goto(`${origin}${base}nndss/?sdk=${sdk}`);
  await active(sdk);
  await status('Pertussis');
  assert.equal(await region('Ohio').getAttribute('aria-label'), 'Ohio · 1737 cases');
  const initial = await history();
  await press('Compare map');
  await status('Ohio · 1,737');
  if (sdk !== 'native') assert(loaded.has(sdk), 'Missing SDK chunk for ' + sdk);
  await page.locator('[data-region="Ohio"][data-sdk-point]').waitFor();
  assert.deepEqual(await history(), initial);

  // A real user click retires the old comparison without applying its suggestion.
  await bar.click();
  await status('The map changed');
  await points.waitFor({ state: 'detached' });
  assert.equal(await region('Ohio').getAttribute('aria-pressed'), 'false');
  assert.equal(await region('California').getAttribute('aria-label'), 'California · 50827 cases');
  const human = await history();
  assert.equal(human.length, initial.length + 1);
  assert.equal(human.at(-1)[1], 'person');
  await press('Compare map');
  await status('California · 50,827');
  await press('Dismiss');
  await status('Kept your current selection');
  await points.waitFor({ state: 'detached' });
  await toolbar.locator(`[data-sdk="${next}"]`).click();
  await active(next);
  assert.equal(new URL(page.url()).searchParams.get('sdk'), next);
  assert.equal(await bar.getAttribute('aria-pressed'), 'true');
  await press('Compare map');
  await status('California · 50,827');
  await page.locator('[data-region="California"][data-sdk-point]').waitFor();
  if (next !== 'native') assert(loaded.has(next), 'Missing SDK chunk for ' + next);
  assert.deepEqual(await history(), human);
  assert.equal(await region('California').getAttribute('aria-pressed'), 'false');

  await press('Select California');
  await status('Selected California on the map');
  const approved = await history();
  assert.deepEqual(approved.slice(0, -1), human);
  assert.equal(approved.at(-1)[1], 'agent');
  assert.equal(await region('California').getAttribute('aria-pressed'), 'true');
  for (const [step, selected, cursor] of [['back', 'false', human], ['forward', 'true', approved]]) {
    await page.locator(`[data-step="${step}"]`).click();
    await page.locator(`[data-region="California"][aria-pressed="${selected}"]`).waitFor();
    assert.equal(await bar.getAttribute('aria-pressed'), 'true');
    assert.equal(await dots.and(page.locator('[data-cursor=true]')).getAttribute('data-commit'), cursor.at(-1)[0]);
    assert.deepEqual(await history(), approved);
  }
  assert.deepEqual(errors, []);
  console.log(`PASS ${sdk} → ${next} · Ohio 1,737 → California 50,827 · dismissed, approved, replayed · ${approved.length} commits`);
}

const browser = await chromium.launch();
try {
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const native = await browser.newPage({ viewport: { width: 1440, height: 940 }, serviceWorkers: 'block' });
  try { await themes(native, origin); }
  finally { await native.close(); }
  const all = [...sdks, 'native'];
  for (const [index, sdk] of all.entries()) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 940 }, serviceWorkers: 'block' });
    try { await exercise(page, origin, sdk, all[(index + 1) % all.length]); }
    finally { await page.close(); }
  }
} finally {
  server.closeAllConnections();
  server.close();
  await browser.close();
}
