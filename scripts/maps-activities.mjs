// Use only visible controls. The rightmost case bin has two areas, not the most areas.
import assert from 'node:assert/strict';

export async function checkActivities(page, state, shot) {
  const guide = key => page.locator('[data-example="' + key + '"]').click();
  const button = name => page.getByRole('button', { name, exact: true });
  const period = page.getByRole('slider', { name: 'Reporting period' });
  const rail = page.getByRole('slider', { name: 'Step in view' });
  const ohio = page.locator('svg.vzf-map [data-region=Ohio]');
  const ranking = page.locator('#ranked button');
  const compare = async (step, total, count = 51) => {
    await state(step, count);
    assert.equal(await page.locator('#total').innerText(), total);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  };

  // The calendar control changes two views only after confirmation.
  await guide('period');
  const annual = page.locator('[data-annual] svg');
  await annual.waitFor();
  const trend = await annual.textContent();
  assert.match(trend, /8976/);
  assert.match(trend, /2752/);
  await period.press('ArrowRight');
  assert.equal(await period.getAttribute('aria-valuetext'), '2025 (preview)');
  await compare(1, '11,728');
  await period.press('Escape');
  assert.equal(await period.getAttribute('aria-valuetext'), 'All weeks');
  await period.press('ArrowRight');
  await period.press('Enter');
  await compare(2, '8,976');
  assert.match(await ohio.getAttribute('aria-label'), /1,?323/);
  assert.match(await ranking.first().innerText(), /Ohio[\s\S]*1,323/);
  assert.equal(await annual.textContent(), trend);
  await shot('period');

  // Save on a specific map observation. Reopen only after verifying its row.
  await guide('replay');
  assert.ok(await button('Save finding').isDisabled());
  await ohio.press('Enter');
  await compare(3, '8,976');
  await button('Save finding').click();
  await compare(4, '8,976');
  const finding = page.locator('[data-finding]');
  const text = 'Ohio · 2025 · 1,323 cases over 52 reported weeks';
  assert.equal(await finding.innerText(), text);
  await period.press('End');
  await period.press('Enter');
  await compare(5, '2,752');
  assert.match(await ohio.getAttribute('aria-label'), /414/);
  assert.equal(await finding.innerText(), text);
  await button('Reopen finding').click();
  await compare(4, '8,976');
  assert.equal(await period.getAttribute('aria-valuetext'), '2025');
  assert.equal(await page.locator('[data-picked]').innerText(), 'Ohio');
  assert.match(await ohio.getAttribute('aria-label'), /1,?323/);
  await shot('replay');
  await rail.press('End');
  await compare(5, '2,752');
  await rail.press('Home');
  await compare(1, '11,728');

  // A preview is transient. A press records one real interval.
  await guide('groups');
  const bins = page.locator('[data-groups] [data-bucket]');
  const high = bins.last();
  const preview = page.locator('#ranked [data-vzf-preview] span');
  const expected = ['Ohio', 'Florida'];
  assert.equal(await bins.count(), 5);
  await high.scrollIntoViewIfNeeded();
  await compare(1, '11,728');
  await high.focus();
  await compare(1, '11,728');
  assert.deepEqual(await preview.allInnerTexts(), expected);
  await bins.nth(3).focus();
  assert.equal(await preview.count(), 0, 'empty bin');
  await high.hover();
  await compare(1, '11,728');
  assert.deepEqual(await preview.allInnerTexts(), expected);
  await high.press('Enter');
  await compare(2, '3,445', 2);
  assert.deepEqual(await ranking.locator('span').allInnerTexts(), expected);
  await shot('groups');
  await rail.press('ArrowLeft');
  await compare(1, '11,728');
  await rail.press('ArrowRight');
  await compare(2, '3,445', 2);
  await guide('counts');
  await button('Clear bin').click();
  await compare(3, '11,728');
  console.log('Verified period preview, commit, cited Ohio replay and two-area group preview.');
}
