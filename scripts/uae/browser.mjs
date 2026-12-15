import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const root = process.cwd();
const { chromium } = createRequire(resolve(root, 'package.json'))('playwright-core');
const url = pathToFileURL(resolve(root, process.argv[2] || 'dist/site/education/explore/index.html'));
const browser = await chromium.launch();

async function check(width) {
  const page = await browser.newPage({ viewport: { width, height: 980 }, offline: true });
  const issues = [];
  page.setDefaultTimeout(4000);
  page.on('pageerror', e => issues.push(e.message));
  page.on('request', request => {
    if (!request.url().startsWith('file:')) issues.push('Non-local resource');
  });
  const next = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const directory = page.locator('#directory');
  const trend = page.locator('#graduates');
  const button = (section, name) => section.getByRole('button', { name, exact: true });
  const stat = section => section.locator('.stat').innerText();
  const region = name => directory.locator('[data-region="' + name + '"]');
  const history = section => section.locator('.history output').innerText();
  const context = section => section.locator('[data-context]').innerText();
  async function checkAgain(section) {
    await button(section, 'Check again').click();
    assert.equal(await context(section), 'No change');
  }
  const layout = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  try {
    await page.goto(url.href);
    await region('Dubai').waitFor();
    await next();
    assert.ok(await layout());
    assert.equal(await stat(directory), '93 listings');
    assert.equal(await directory.locator('svg.vzf-map [data-label]').count(), 7);
    const alignment = await directory.evaluate(panel => [...panel.querySelectorAll('[data-label]')].every(dot => {
      const polygon = [...panel.querySelectorAll('[data-region]')].find(path => path.dataset.region === dot.dataset.label);
      return polygon?.isPointInFill(new DOMPoint(dot.cx.baseVal.value, dot.cy.baseVal.value));
    }));
    assert.ok(alignment);
    for (const sheet of [directory, trend]) {
      await sheet.locator('.context summary').press('Enter');
      assert.match(await context(sheet), /^Full view/);
      await checkAgain(sheet);
    }
    assert.equal(await history(directory), 'Step 1 of 1');
    await region('Dubai').press('Enter');
    await next();
    assert.equal(await history(directory), 'Step 2 of 2');
    assert.equal(await stat(directory), '51 listings');
    await button(directory, 'Back').click();
    await next();
    assert.equal(await history(directory), 'Step 1 of 2');
    assert.equal(await stat(directory), '93 listings');
    assert.equal(await directory.locator('li').count(), 7);
    assert.equal(await directory.locator('[data-region][aria-pressed=true]').count(), 0);
    await button(directory, 'Forward').click();
    await next();
    assert.equal(await history(directory), 'Step 2 of 2');
    assert.equal(await stat(directory), '51 listings');
    assert.equal(await region('Dubai').getAttribute('aria-pressed'), 'true');
    await region('Sharjah').press('Shift+Enter');
    await next();
    assert.equal(await stat(directory), '62 listings');
    assert.match(await context(directory), /Map/);
    assert.equal(await context(trend), 'No change');
    await button(directory, 'Zoom to selection').click();
    await next();
    assert.equal(await stat(directory), '62 listings');
    assert.equal(await context(directory), 'Updated · Map');
    await checkAgain(trend);
    await button(directory, 'Back').click();
    await button(directory, 'Forward').click();
    await button(directory, 'Fit map').click();
    await button(directory, 'Radius').click();
    await directory.locator('.vzf-spatial input').fill('55.3 25.2 0.01');
    await button(directory, 'Apply filter').click();
    await directory.getByRole('alert').filter({ hasText: 'No reference dots' }).waitFor();
    assert.equal(await stat(directory), '62 listings');
    await button(directory, 'Box').click();
    await directory.locator('.vzf-spatial input').fill('51 22, 54.5 25');
    assert.ok(await layout());
    await button(directory, 'Apply filter').click();
    await next();
    assert.equal(await stat(directory), '22 listings');
    assert.equal(await directory.getByRole('alert').count(), 0);
    await button(directory, 'Back').click();
    assert.equal(await stat(directory), '62 listings');
    await button(directory, 'Clear selection').click();
    await next();
    assert.equal(await stat(directory), '93 listings');
    await button(directory, 'Box').click();
    await checkAgain(directory);
    await button(directory, 'Hide dots').click();
    await next();
    assert.equal(await context(directory), 'Updated · Map');
    assert.equal(await directory.locator('.vzf-spatial input').count(), 0);
    await checkAgain(directory);
    await button(directory, 'Show dots').click();
    await next();
    assert.equal(await context(directory), 'Updated · Map');
    await button(directory, 'Radius').click();
    await directory.locator('.vzf-spatial input').fill('55.3294313 24.95109 65');
    assert.equal(await stat(directory), '93 listings');
    await button(directory, 'Apply filter').click();
    await next();
    assert.equal(await stat(directory), '65 listings');
    assert.deepEqual(await directory.locator('li span').allTextContents(), ['Dubai', 'Sharjah', 'Ajman']);
    const timeline = await history(directory);
    await checkAgain(directory);
    const year = trend.getByRole('slider', { name: 'Graduation year' });
    assert.equal(await stat(trend), '52,320 in 2020');
    await year.press('End');
    await next();
    assert.equal(await context(trend), 'No change');
    assert.equal(await stat(trend), '52,320 in 2020');
    await year.press('Enter');
    await next();
    assert.equal(await stat(trend), '69,041 in 2024');
    assert.match(await context(trend), /Yearly totals/);
    assert.match(await context(trend), /Graduate ranges/);
    assert.equal(await context(directory), 'No change');
    await checkAgain(directory);
    const group = trend.locator('[data-bucket]').first();
    await group.scrollIntoViewIfNeeded();
    // A pending scroll event deliberately clears linked previews.
    await next();
    await group.focus();
    assert.equal(await trend.locator('li[data-vzf-preview]').count(), 8);
    await group.press('Enter');
    await next();
    assert.equal(await trend.locator('li').count(), 8);
    assert.match(await context(trend), /^Updated · .*Field list/);
    assert.doesNotMatch(await context(trend), /Yearly totals/);
    await button(trend, 'Clear range').click();
    await next();
    assert.equal(await trend.locator('li').count(), 10);
    await trend.getByRole('button', { name: 'select 2023 (62520)' }).press('Enter');
    await next();
    assert.equal(await stat(trend), '62,520 in 2023');
    assert.equal(await year.getAttribute('aria-valuetext'), '2023');
    assert.equal(await stat(directory), '65 listings');
    assert.equal(await history(directory), timeline);
    assert.ok(await layout());
    assert.deepEqual(issues, []);
    if (process.env.VIZ_SCREENSHOTS) {
      await page.screenshot({ path: resolve(process.env.VIZ_SCREENSHOTS, 'uae-' + width + '.png'), fullPage: true });
    }
    console.log('UAE explorer passed at', width, 'px');
  } catch (error) {
    console.error(issues, (await page.locator('body').innerText()).slice(0, 500));
    throw error;
  } finally { await page.close(); }
}
try {
  for (const width of [1280, 375, 320]) await check(width);
} finally { await browser.close(); }
