import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { verifyPointer } from './chart-pointer.mjs';

const url = process.argv[2] ?? new URL('../dist/catalog/index.html', import.meta.url).href;
const dot = (label) => 'circle[data-measure=' + JSON.stringify(label) + ']';
const read = (page) => page.locator('.context pre').evaluate((el) => JSON.parse(el.textContent));

async function exercise(page, id, width) {
  const chart = page.locator('[data-chart="' + id + '"]');
  await page.evaluate((id) => {
    location.hash = id;
  }, id);
  await chart.waitFor();
  const count = await chart.locator('circle[data-measure]').count();
  const ready = () => page.locator('#screen-status[data-count="' + count + '"]').waitFor();
  await ready();
  const first = await read(page);
  assert.equal(first.measurements.kind, 'full', id);
  assert.equal(first.description.charts[0].details.glyph, id);
  assert.equal(first.measurements.marks.length, count);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id + ' overflow');
  assert.deepEqual(
    await chart.locator('circle[data-measure]').evaluateAll((dots) =>
      dots
        .filter((dot) => {
          const r = dot.getBoundingClientRect();
          return (
            document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) !== dot &&
            r.top >= 0 &&
            r.bottom <= innerHeight
          );
        })
        .map((el) => el.dataset.measure),
    ),
    [],
    id + ' overlapping targets',
  );
  const projection = page.locator('.projection');
  if (await projection.count()) {
    await verifyPointer(page, page.locator('#point'), dot(first.measurements.marks[0].label), id + ' perspective');
    await projection.click();
    await ready();
    const flat = await read(page);
    const details =
      flat.description.kind === 'full' ? flat.description.charts[0].details : flat.description.changed[0].chart.details;
    assert.equal(details.flat, true, id);
    assert.notEqual(details.encoding, first.description.charts[0].details.encoding, id);
    assert.equal(details.encoding, await page.locator('.encoding').innerText());
  }
  const before = (await read(page)).measurements;
  await page.locator('.edit').click();
  await ready();
  const update = (await read(page)).measurements;
  if (update.kind === 'delta') assert.equal(update.base, before.snapshot, id);
  if (id === 'bubble') assert.equal(update.kind, 'delta');
  const old = new Map(first.measurements.marks.map((m) => [m.label, m.measure]));
  const target = (update.changes ?? update.marks).find((m) => old.has(m.label) && old.get(m.label) !== m.measure);
  assert.ok(target, id + ' requires a changed measurement');
  const choices = await chart.locator('circle[data-measure]').evaluateAll((dots) => dots.map((d) => d.dataset.measure));
  const keep = choices.find((label) => label !== target.label) ?? target.label;
  const selected = chart.locator('g[role=button]:has(' + dot(keep) + ')');
  await selected.press('Enter');
  await ready();
  const after = (await read(page)).measurements;
  assert.ok(
    (after.changes ?? after.marks).some((m) => m.label === keep && m.outline === 'selected'),
    id,
  );
  // A tool target is not a chart edit. The selection update must remain available.
  await page.locator('#subject').selectOption({ value: target.label });
  await ready();
  assert.deepEqual((await read(page)).measurements, after, id);
  await verifyPointer(page, page.locator('#point'), dot(target.label), id);
  assert.equal(await selected.getAttribute('aria-pressed'), 'true', id);
  // Same time, height or target value. The live position must still distinguish the two marks.
  const tied = {
    xrange: ['Publish start', 'Publish end'],
    errorbar: ['East P10', 'East median'],
    bullet: ['West goal'],
  }[id];
  for (const label of tied ?? []) {
    await page.locator('#subject').selectOption({ value: label });
    await verifyPointer(page, page.locator('#point'), dot(label), id + ' ' + label);
    assert.equal(await selected.getAttribute('aria-pressed'), 'true');
  }
  const sharing = page.locator('.sharing input');
  await sharing.uncheck();
  assert.equal(await page.locator('#point').isDisabled(), true);
  assert.equal(await page.locator('.context pre').count(), 0);
  assert.equal(await selected.getAttribute('aria-pressed'), 'true');
  await page.locator('#clear').click();
  assert.equal(await selected.getAttribute('aria-pressed'), 'false');
  await selected.press('Space');
  assert.equal(await selected.getAttribute('aria-pressed'), 'true');
  await sharing.check();
  await ready();
  const restored = (await read(page)).measurements;
  assert.equal(restored.kind, 'full');
  assert.ok(restored.marks.some((m) => m.label === target.label && m.measure === target.measure));
  console.log(width, id, count, 'marks,', update.kind, 'pointed to', target.label, target.measure);
}

async function check(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 880 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.setDefaultTimeout(9000);
  try {
    await page.goto(url);
    await page.locator('[data-chart="bubble"]').waitFor();
    const ids = await page.locator('.picker option').evaluateAll((items) => items.map((el) => el.value));
    assert.equal(new Set(ids).size, 37);
    for (const id of ids) await exercise(page, id, width);
    await page.locator('.sharing input').uncheck();
    if (width < 760) {
      await page.locator('.picker').selectOption('sankey');
    } else {
      await page.getByRole('searchbox').fill('sank');
      await page.locator('a[href="#sankey"]').click();
    }
    await page.locator('[data-chart="sankey"]').waitFor();
    assert.equal(await page.locator('.sharing input').isChecked(), false);
    assert.equal(await page.locator('.context pre').count(), 0);
    await page.locator('.sharing input').check();
    await page.locator('#screen-status[data-count]').waitFor();
    assert.equal((await read(page)).description.charts[0].details.glyph, 'sankey');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch();
try {
  await Promise.all([320, 1280].map((width) => check(browser, width)));
} finally {
  await browser.close();
}
