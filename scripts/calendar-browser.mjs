import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: process.env.VZF_CHROME });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(6000);
  for (const width of [1180, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(process.argv[2] ?? new URL('../dist/calendar/index.html', import.meta.url).href);
    const chart = page.locator('svg.vzf-line');
    const team = page.getByRole('button', { name: 'Select series South' });
    const plot = page.getByRole('application', { name: /^Window of Day/ });
    const dots = chart.locator('.vzf-line-dot');
    const readout = (text) => page.locator('dd').getByText(text, { exact: true }).waitFor();
    const step = (n) => page.locator('dd').last().getByText(String(n), { exact: true }).waitFor();
    await team.waitFor();
    assert.equal(await dots.count(), 34);
    // The keyboard target spans the plot. A missing style scope would paint it solid black.
    assert.equal(await plot.evaluate(node => getComputedStyle(node).fill), 'rgba(0, 0, 0, 0)');
    assert.equal(await chart.locator('.vzf-line-path').count(), 2);
    const before = await dots.first().getAttribute('cx');
    await team.click();
    await readout('South team');
    await step(1);
    assert.equal(await team.getAttribute('aria-pressed'), 'true');
    await plot.press('+');
    await readout('Zoomed');
    await step(2);
    const dates = '2026-03-05T00:00:00.000Z – 2026-03-13T00:00:00.000Z';
    assert((await chart.getAttribute('aria-label')).includes(dates));
    assert((await chart.locator('.vzf-window-words').textContent()).includes(dates));
    const note = await chart.locator('.vzf-window-words').boundingBox();
    assert(note.x >= 0 && note.x + note.width <= width);
    const highest = await dots.evaluateAll(nodes => Math.min(...nodes.map(node => node.getBoundingClientRect().top)));
    assert(note.y + note.height < highest, 'The wrapped UTC bounds must clear the highest mark');
    assert.notEqual(await dots.first().getAttribute('cx'), before);
    assert.equal(await dots.count(), 34);
    assert.equal(await team.getAttribute('aria-pressed'), 'true');
    await team.press('Enter');
    await readout('None');
    await step(3);
    await team.press('Space');
    await readout('South team');
    await step(4);
    await plot.press('0');
    await readout('Full range');
    await step(5);
    assert.equal(await dots.first().getAttribute('cx'), before);
    assert.equal(await team.getAttribute('aria-pressed'), 'true');
    await page.getByRole('button', { name: 'Clear selection' }).click();
    await readout('None');
    await step(6);
    // The middle half of the full horizontal range covers 5–13 March.
    const box = await plot.boundingBox();
    const y = box.y + box.height * 0.5;
    await page.mouse.move(box.x + box.width * 0.25, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.75, y, { steps: 4 });
    await page.mouse.up();
    await readout('2026-03-05 – 2026-03-13');
    await step(7);
    assert.equal(await team.getAttribute('aria-pressed'), 'false');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log(width, 'calendar window, 34 marks, team click, Enter, Space, reset and date brush passed');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
