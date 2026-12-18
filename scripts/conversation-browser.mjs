import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { server, base } from './cdc-site.mjs';

async function checkEmphasis(finding, index) {
  if (index === 0) {
    const selected = finding.locator('.vzf-barrect.vzf-selected');
    assert.equal(await selected.count(), 1);
    assert.match(await selected.textContent(), /Central/);
  } else if (index === 1) {
    const line = finding.locator('line[data-brush="in-force"]');
    const dot = finding.locator('.vzf-line-dot').nth(1);
    assert.equal(await line.getAttribute('x1'), await dot.getAttribute('cx'));
  } else if (index === 2) {
    const lit = await finding.locator('td').evaluateAll(cells => cells
      .filter(cell => cell.style.borderColor === 'currentcolor').map(cell => cell.textContent));
    assert.deepEqual(lit, ['13.7']);
  } else if (index === 3) {
    assert.equal(await finding.locator('.vzf-dot.vzf-dim').count(), 17);
    const bright = finding.locator('.vzf-dot:not(.vzf-dim)');
    assert.equal(await bright.count(), 1);
    assert.match(await bright.textContent(), /queue .* 11 .*minutes .* 18/);
  } else {
    assert.equal(await finding.locator('.vzf-histbar.vzf-selected').count(), 1);
    assert.ok(await finding.locator('.vzf-histbar').nth(2).evaluate(bar => bar.classList.contains('vzf-selected')));
  }
}

const browser = await chromium.launch();
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  for (const width of [1440, 375, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (!r.ok()) errors.push(r.url()); });
    page.setDefaultTimeout(10000);
    await page.goto('http://127.0.0.1:' + server.address().port + base + 'recipes/conversation/');
    const button = name => page.getByRole('button', { name }).first();
    const panels = page.getByRole('article');
    await page.locator('.vzf-barrect').first().waitFor();
    assert.equal(await panels.count(), 2);
    await button('Save finding').click();
    await panels.nth(1).getByRole('button', { name: 'Save finding' }).click();
    for (let i = 0; i < 3; i++) await button(/^Next/).click();
    await button('Replay last result').click();
    assert.equal(await panels.count(), 5);
    await page.getByText('Duplicate ignored').waitFor();
    const selectors = ['.vzf-barrect', '.vzf-line-dot', 'table button', '.vzf-dot', '.vzf-histbar'];
    const counts = [];
    for (const [i, selector] of selectors.entries()) {
      const marks = panels.nth(i).locator(selector);
      await marks.first().scrollIntoViewIfNeeded();
      await marks.first().waitFor();
      counts.push(await marks.count());
    }
    assert.deepEqual(counts.slice(0, 4), [3, 3, 6, 18]);
    assert.ok(counts[4] > 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (process.env.VIZ_SCREENSHOTS) await page.screenshot({
      path: process.env.VIZ_SCREENSHOTS + '/conversation-' + width + '.png', fullPage: true,
    });
    for (const i of [0, 1, 2, 3, 4]) {
      const panel = panels.nth(i);
      const heading = await panel.getByRole('heading').innerText();
      const target = i === 2 ? panel.locator('table button') :
        i === 4 ? panel.locator('.vzf-hist-hit') : panel.locator('svg [tabindex="0"]');
      if (i === 1 || i === 3) {
        await panel.locator('.vzf-brush-start').press('Enter');
        const thumb = panel.getByRole('slider').first();
        await thumb.press('ArrowRight');
        await thumb.press('Enter');
      } else {
        await target.first().press('Enter');
      }
      await page.getByText('Interaction on ' + heading, { exact: true }).waitFor();
    }
    for (const i of [2, 3, 4]) await panels.nth(i).getByRole('button', { name: 'Save finding' }).click();
    const open = () => button('Open Story (5)').click();
    await open();
    const findings = page.locator('[data-vzf="workspace-finding"]');
    await findings.nth(4).waitFor();
    for (const [i, text] of ['Central', '2026-03-17', 'Central · Afternoon', '11 people in line', '6.8–8.2 min'].entries()) {
      const finding = findings.nth(i);
      const phrase = finding.locator('[data-vzf="inline-phrase"]');
      assert.equal(await phrase.innerText(), text);
      await phrase.hover();
      await checkEmphasis(finding, i);
      // Keep the pointer in the page gutter while focus scrolls the next
      // phrase into view. Hover takes priority over keyboard emphasis.
      await page.mouse.move(1, 1);
      assert.equal(await findings.locator('[aria-pressed="true"]').count(), 0);
      await phrase.focus();
      await checkEmphasis(finding, i);
      await phrase.press('Escape');
      assert.equal(await findings.locator('.vzf-selected, [data-brush="in-force"], .vzf-dim').count(), 0);
      assert.equal(await findings.locator('td').evaluateAll(cells => cells.some(cell => cell.style.borderColor === 'currentcolor')), false);
    }
    await button('Back to charts').click();
    await open();
    await findings.nth(1).waitFor();
    await button('Withdraw desk summary access').click();
    await findings.first().getByText('The complete finding is unavailable.').waitFor();
    assert.equal(await findings.first().locator('svg').count(), 0);
    assert.equal(await findings.nth(1).locator('.vzf-line-dot').count(), 3);
    await button('Restore desk summary access').click();
    await findings.first().locator('.vzf-barrect').first().waitFor();
    await button('Back to charts').click();
    await button('Move later').click();
    await panels.nth(1).locator('.vzf-barrect').first().waitFor();
    await button('Withdraw desk summary access').click();
    assert.equal(await page.getByText('Result unavailable').count(), 1);
    assert.equal(await page.locator('.vzf-barrect').count(), 0);
    await button('Restore desk summary access').click();
    await panels.nth(1).locator('.vzf-barrect').first().waitFor();
    await button('Dismiss').click();
    assert.equal(await panels.count(), 4);
    assert.deepEqual(errors, []);
    console.log(width, 'marks', counts, 'Story, replay, keyboard, reorder, withdrawal, restore and dismiss passed');
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
