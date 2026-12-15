import assert from 'node:assert/strict';

// Use the real built dashboard and session. The parent chain excludes the sibling.
export async function checkPages(page, url) {
  const loaded = [];
  const observe = request => {
    if (/\/earlier-[^/]+\.js$/.test(new URL(request.url()).pathname)) loaded.push(request.url());
  };
  page.on('request', observe);
  try {
    await page.goto(new URL('?history', url).href);
    await page.locator('#history[aria-busy=false]').waitFor();
    async function move(selector) {
      await page.click(selector);
      await page.locator('#history[aria-busy=false]').waitFor();
      return page.locator('#steps [aria-current=step]').getAttribute('data-step');
    }
    const start = await page.locator('#steps [aria-current=step]').getAttribute('data-step');
    const picked = await move('#east-west');
    const agent = await move('#agent');
    assert.equal(loaded.length, 0);
    const drawer = page.locator('#history-reader summary');
    await drawer.click();
    const more = page.locator('#history-page button');
    await more.waitFor();
    assert.equal(loaded.length, 1);
    const entries = () => page.locator('#history-page li').allTextContents();
    assert.deepEqual(await entries(), [agent + ' · agent · orders', picked + ' · person · region']);
    await more.click();
    await more.waitFor({ state: 'hidden' });
    assert.equal((await entries())[2], start + ' · system · region');
    assert.equal(await move('#back'), picked);
    const fork = await move('#west-south');
    assert.deepEqual(await entries(), [fork + ' · person · region', picked + ' · person · region']);
    await drawer.click();
    await page.waitForFunction(() => !document.querySelector('#history-page li'));
    await drawer.click();
    await more.waitFor();
    assert.equal(loaded.length, 1);
    assert.equal((await entries()).length, 2);
    console.log('The history drawer loaded on demand, followed parents, and discarded the previous path.');
  } finally {
    page.off('request', observe);
  }
}
