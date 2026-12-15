import assert from 'node:assert/strict';

// One real session, including the branches created under other renderers.
export async function checkHistory(page, ready, packet, marks, point, chunks) {
  assert.ok(!chunks.has('historyPanel'), 'Context Binding loaded the history controls');
  await page.click('#mode');
  await ready(4);
  assert.ok(chunks.has('historyPanel'));
  assert.equal(await page.getByRole('link', { name: /History guide/ }).getAttribute('href'),
    'https://github.com/footprintjs/vizfootprint/tree/main/ui/src/history');
  const current = page.locator('#steps [aria-current=step]');
  const path = () => page.locator('#steps button').evaluateAll(steps => steps.map(step => step.dataset.step));
  const counts = { East: 19, West: 34, South: 23, North: 42 };
  const all = Object.keys(counts);
  const pair = ['East', 'West'], below = ['East', 'West', 'South'], other = ['West', 'South'];
  let original = await path();
  assert.equal(original.length, 1);
  assert.ok(await page.isDisabled('#back'));
  assert.equal((await packet()).descriptions.dataVersion, 'sample-orders-v1');

  for (const [engine, selector] of Object.entries(marks)) {
    if (engine !== 'd3') await page.click('[data-engine="' + engine + '"]');
    async function picture(names, actor, expected, id = expected.at(-1)) {
      await page.locator('#history[aria-busy=false]').waitFor();
      await ready(names.length);
      assert.equal(await page.locator('#refusal').textContent(), '');
      assert.deepEqual(await path(), expected);
      assert.equal(await current.getAttribute('data-step'), id);
      assert.equal(await current.getAttribute('data-writer'), actor);
      assert.equal((await packet()).descriptions.cursor, id, 'assistant received the displayed step');
      assert.deepEqual(await page.locator('#region option').allTextContents(), names);
      assert.deepEqual(await page.locator('#facts span').allTextContents(), names.map(n => n + ' · ' + counts[n]));
      assert.equal(await page.locator('#chart ' + selector).count(), names.length);
    }
    const openingActor = engine === 'd3' ? 'system' : 'person';
    await picture(all, openingActor, original);
    if (engine === 'highcharts') {
      await page.click('#zoom');
      await ready(2);
      assert.deepEqual(await page.locator('#region option').allTextContents(), other);
      assert.deepEqual(await path(), original);
      assert.equal((await packet()).descriptions.cursor, original.at(-1));
    }

    async function append(control, names, actor, parent) {
      await page.click(control);
      await page.locator('#history[aria-busy=false]').waitFor();
      const id = await current.getAttribute('data-step');
      assert.ok(id && !parent.includes(id));
      const next = [...parent, id];
      await picture(names, actor, next);
      return next;
    }
    const selected = await append('#east-west', pair, 'person', original);
    const filtered = await append('#agent', below, 'agent', selected);
    assert.ok(await page.isDisabled('#forward'));
    await page.click('#back');
    await picture(pair, 'person', filtered, selected.at(-1));
    await page.click('#forward');
    await picture(below, 'agent', filtered);
    await page.locator('#steps button').nth(selected.length - 1).click();
    await picture(pair, 'person', filtered, selected.at(-1));

    const branch = await append('#west-south', other, 'person', selected);
    const fork = await page.inputValue('#paths');
    assert.ok(fork && fork !== 'main');
    assert.notEqual(branch.at(-1), filtered.at(-1));
    await page.selectOption('#paths', 'main');
    await picture(below, 'agent', filtered);
    await page.selectOption('#paths', fork);
    await picture(other, 'person', branch);
    await page.setViewportSize({ width: 375, height: 740 });
    await page.click('#same');
    await ready(2);
    await point(engine, 'West', 0);
    await picture(other, 'person', branch);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await current.evaluate(step => {
      const rail = step.parentElement.getBoundingClientRect(), box = step.getBoundingClientRect();
      return box.left >= rail.left - 1 && box.right <= rail.right + 1;
    }));
    await page.setViewportSize({ width: 1180, height: 850 });
    await page.selectOption('#paths', 'main');
    await picture(below, 'agent', filtered);
    original = await append('#all', all, 'person', filtered);
    console.log(engine, 'replayed user and agent filters, forked and resumed both paths with matching context');
  }
}
