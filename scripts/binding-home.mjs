import assert from 'node:assert/strict';
import { verifyPointer } from './chart-pointer.mjs';

export async function checkHome(page, url) {
  await page.goto(new URL('../../', url).href);
  const open = page.locator('#binding button');
  assert.equal(await page.locator('#live-binding iframe').count(), 0);
  const link = await page.locator('#binding .binding-links a').evaluate(el => el.href);
  assert.equal(link, url);
  assert.equal(await page.locator('#history-binding .binding-links a').evaluate(el => el.href), url + '?history');
  assert.equal(await page.locator('#live-history iframe').count(), 0);

  for (const width of [375, 1180]) {
    await page.setViewportSize({ width, height: 800 });
    await open.click();
    const container = page.locator('#live-binding iframe');
    const frame = await (await container.elementHandle()).contentFrame();
    await frame.locator('#screen-status[data-count="4"]').waitFor();
    await frame.click('#change');
    await frame.locator('#screen-status[data-count="4"]').waitFor();
    assert.equal(await frame.locator('#values').innerText(), '1 changed');
    assert.equal(await frame.locator('#structure').innerText(), '0 changed');
    await verifyPointer(frame, frame.locator('#point'), '#chart rect[data-region="East"]', 'gallery ' + width);
    const box = await frame.locator('#chart rect[data-region="East"]').boundingBox();
    assert.ok(box && box.y > 0 && box.y + box.height < 800, 'pointer target is visible on the outer page');
    await frame.locator('summary:visible').click();
    await frame.waitForFunction(() => document.documentElement.scrollHeight <= innerHeight + 1);
    assert.ok(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await open.click();
    assert.equal(await container.count(), 0);
    assert.equal(await open.getAttribute('aria-expanded'), 'false');
    console.log(width, 'px gallery opened, measured, pointed, inspected and closed');
  }
}
