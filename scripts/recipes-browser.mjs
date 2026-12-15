// Use the portable page by default, or pass the built gallery URL.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const pageURL = process.argv[2] ?? new URL('../dist/recipes/index.html', import.meta.url).href;
const recipes = {
  trend: { count: 22, layers: ['actual', 'average'] },
  compare: { count: 24, layers: ['actual', 'prior'] },
  variance: { count: 12, layers: ['variance'] },
};

// The public pointer clears before the answer arrives. Sample the visible ring
// during its hold and match it to an actual selected SVG mark in that frame.
function recordRings() {
  const samples = [];
  let frame;
  function sample() {
    const stage = document.querySelector('.vzf-pointer[data-pointer="highlighted"]');
    const ring = stage?.querySelector('.vzf-pointer-highlight:not([hidden])');
    const note = stage?.querySelector('.vzf-pointer-note:not([hidden])');
    if (ring?.checkVisibility() && note?.checkVisibility()) {
      const { x, y, width, height } = ring.getBoundingClientRect();
      const mark = [...document.querySelectorAll(
        '.vzf-barrect[aria-pressed=true], .vzf-line-dot.vzf-selected, svg g[aria-pressed=true] path',
      )].find(el => {
        const b = el.getBoundingClientRect();
        return b.width && b.height && Math.hypot(b.x + b.width/2 - x - width/2, b.y + b.height/2 - y - height/2) < 1;
      });
      const bounds = note.getBoundingClientRect();
      if (mark && bounds.left >= -1 && bounds.right <= innerWidth + 1) {
        const layer = mark.closest('[data-layer]')?.dataset.layer ?? 'variance';
        const text = note.textContent;
        const last = samples.at(-1);
        if (last?.layer === layer && last.text === text) last.frames++;
        else samples.push({ layer, text, frames: 1 });
      }
    }
    frame = requestAnimationFrame(sample);
  }
  frame = requestAnimationFrame(sample);
  return () => { cancelAnimationFrame(frame); return samples; };
}

async function point(page, key, month) {
  const { count, layers } = recipes[key];
  if (await page.locator(`#screen-status[data-count="${count}"]`).count() === 0) {
    await page.locator(`button[data-recipe="${key}"]`).click();
  }
  await page.locator(`#screen-status[data-count="${count}"]`).waitFor({ state: 'attached' });
  await page.locator('#point:enabled').waitFor();
  assert.equal(await page.locator('#month').inputValue(), month);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), key + ' overflows');
  const observer = await page.evaluateHandle(recordRings);
  try {
    await page.locator('#point').click();
    await page.locator(`#screen-status[data-pointed="${layers.length}"]`).waitFor({ state: 'attached' });
    const samples = await observer.evaluate(stop => stop());
    assert.deepEqual(samples.map(s => s.layer).sort(), [...layers].sort(), JSON.stringify(samples));
    const readings = {};
    for (const { layer, text, frames } of samples) {
      assert.ok(frames >= 2 && text.includes(month), `${key} ${layer} ${frames} frames, ${text}`);
      const value = text.match(/·\s*(-?[\d.]+) USD thousands/);
      assert.ok(value && Number.isFinite(Number(value[1])), text);
      readings[layer] = Number(value[1]);
    }
    assert.equal(await page.locator('#month').inputValue(), month);
    return readings;
  } finally {
    await observer.dispose();
  }
}

async function guides(page) {
  const guide = page.locator('#guide');
  const caption = page.locator('.vzf-y-target-label');
  await guide.selectOption('mean');
  assert.equal(await caption.textContent(), 'Mean sales: 113');
  await page.click('#increase');
  assert.equal(await caption.textContent(), 'Mean sales: 113.25');
  await page.click('#decrease');
  await guide.selectOption('median');
  assert.equal(await caption.textContent(), 'Median sales: 106.5');
  await guide.selectOption('off');
  assert.equal(await caption.count(), 0);
}

async function threshold(page) {
  const rule = page.locator('.plot svg > line');
  const x = Number(await rule.getAttribute('x1'));
  await page.selectOption('#threshold', '5');
  const changed = Number(await rule.getAttribute('x1'));
  assert.ok(changed > x);
  assert.equal(changed, Number(await rule.getAttribute('x2')));
  await page.waitForFunction(() => document.querySelector('pre').textContent.includes('"target": 5'));
  await page.selectOption('#threshold', '0');
  assert.equal(x, Number(await rule.getAttribute('x1')));
}

async function check(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: width === 375 ? 812 : 900 }, hasTouch: width === 375 });
  const errors = [];
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const path = route.request().url();
    // The portable file stays self-contained. The built gallery splits its same-site chunks.
    const assets = new URL('../assets/', pageURL).href;
    if (path === pageURL || (pageURL.startsWith('http') && path.startsWith(assets))) return route.continue();
    errors.push('Unexpected resource ' + route.request().url().slice(0, 100));
    return route.abort();
  });
  try {
    await page.goto(pageURL);
    const month = page.locator('#month');
    const actual = page.locator('[data-value="actual"]');
    await page.locator('#screen-status[data-count="22"]').waitFor({ state: 'attached' });
    assert.equal(await month.inputValue(), 'Sep');
    assert.match(await actual.innerText(), /\$150k/);
    await guides(page);
    await month.selectOption('Aug');
    async function inspect(reverse = false) {
      const order = reverse ? ['variance', 'compare', 'trend'] : ['trend', 'compare', 'variance'];
      const readings = {};
      for (const key of order) readings[key] = await point(page, key, 'Aug');
      const { trend, compare, variance } = readings;
      assert.equal(trend.actual, compare.actual);
      return { ...trend, ...compare, ...variance };
    }
    const before = await inspect();
    assert.deepEqual(before, { actual: 117, average: 110, prior: 96, variance: 0 });
    await threshold(page);
    const original = await actual.innerText();
    await page.locator('#increase').click();
    assert.notEqual(await actual.innerText(), original);
    const after = await inspect(true);
    assert.equal(after.actual, before.actual + 3);
    assert.ok(Math.abs(after.average - before.average - 1) < 1e-8);
    assert.equal(after.prior, before.prior);
    assert.equal(after.variance, before.variance + 3);
    await page.locator('#decrease').click();
    assert.equal(await actual.innerText(), original);
    assert.equal(await month.inputValue(), 'Aug');
    assert.deepEqual(errors, []);
    console.log(width, 'px, all three charts, month selection and measured pointer edits passed', { before, after });
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch();
try {
  for (const width of [1280, 375]) await check(browser, width);
} finally {
  await browser.close();
}
