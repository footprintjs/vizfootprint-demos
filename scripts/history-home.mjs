import assert from 'node:assert/strict';

// Match the rendered D3 bars and the assistant's receipt to the same confirmed step.
async function picture(frame, writer, regions) {
  await frame.locator('#history[aria-busy=false]').waitFor();
  await frame.locator('#screen-status[data-count="' + regions.length + '"]').waitFor();
  const current = frame.locator('#steps [aria-current=step]');
  const id = await current.getAttribute('data-step');
  assert.ok(id);
  assert.equal(await current.getAttribute('data-writer'), writer);
  assert.equal(await frame.locator('#packet').evaluate(el => JSON.parse(el.textContent).descriptions.cursor), id);
  const bars = frame.locator('#chart svg[data-chart=d3] rect[data-region]');
  assert.deepEqual(await bars.evaluateAll(nodes => nodes.map(el => el.dataset.region)), regions);
  return id;
}

export async function checkHistoryHome(page, url) {
  let requests = 0;
  const observe = request => { if (request.url() === url + '?history') requests++; };
  page.on('request', observe);
  try {
    await page.goto(new URL('../../', url).href);
    const toggle = page.locator('#history-binding button[aria-controls=live-history]');
    const container = page.locator('#live-history iframe');
    async function open() {
      assert.equal(await container.count(), 0);
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      const before = requests;
      await toggle.click();
      const frame = await (await container.elementHandle()).contentFrame();
      await picture(frame, 'system', ['East', 'West', 'South', 'North']);
      assert.equal(requests, before + 1);
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      assert.equal(await frame.locator('#steps button').count(), 1);
      assert.equal(await page.locator('#live-binding iframe').count(), 0);
      return frame;
    }

    assert.equal(requests, 0, 'the gallery should wait for a click before loading history');
    for (const width of [375, 1180]) {
      await page.setViewportSize({ width, height: 800 });
      const frame = await open();
      await frame.click('#east-west');
      const pair = await picture(frame, 'person', ['East', 'West']);
      await frame.click('#agent');
      const original = await picture(frame, 'agent', ['East', 'West', 'South']);
      await frame.click('#back');
      assert.equal(await picture(frame, 'person', ['East', 'West']), pair);
      await frame.click('#west-south');
      const fork = await picture(frame, 'person', ['West', 'South']);
      assert.notEqual(fork, original);
      const path = await frame.inputValue('#paths');
      assert.ok(path && path !== 'main');
      await frame.selectOption('#paths', 'main');
      assert.equal(await picture(frame, 'agent', ['East', 'West', 'South']), original);
      await frame.click('#history-reader summary');
      await frame.locator('#history-page li').nth(1).waitFor();
      await frame.waitForFunction(() => document.documentElement.scrollHeight <= innerHeight + 1);
      for (const surface of [frame, page]) {
        assert.ok(await surface.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      await toggle.click();
      await open();
      await toggle.click();
      assert.equal(await container.count(), 0);
      console.log(width, 'px inline history forked, restored the agent step and reopened at the start');
    }
    assert.equal(requests, 4, 'one history document per open');
  } finally {
    page.off('request', observe);
  }
}
