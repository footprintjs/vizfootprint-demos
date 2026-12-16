// Exercise the portable file or the built gallery with its actual repository base path.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const url = new URL(process.argv[2] ?? '../dist/accessible/index.html', import.meta.url);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1120, height: 900 } });
const errors = [];
page.setDefaultTimeout(5500);
page.on('pageerror', error => errors.push(error.message));
const station = name => page.getByRole('radio', { name });
const rack = page.locator('.rack');
const rides = page.locator('.departures');
const packet = async () => {
  await page.locator('.context pre').waitFor({ state: 'attached' });
  return page.locator('.context pre').evaluate(node => JSON.parse(node.textContent));
};
const cells = section => section.locator('tbody tr').first().locator('th, td').allTextContents();
const focused = locator => locator.evaluate(el =>
  el === document.activeElement && el.matches(':focus-visible') && parseFloat(getComputedStyle(el).outlineWidth) > 0);
const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

try {
  if (url.protocol === 'file:') {
    await page.goto(url.href);
  } else {
    await page.goto(new URL('../../', url).href);
    const open = page.getByRole('link', { name: 'Accessible infographics' });
    assert.equal(await open.evaluate(link => link.href), url.href);
    await open.click();
    await page.waitForURL(url.href);
  }
  await page.getByRole('heading', { name: 'Harbor Park bike share' }).waitFor();
  const first = await packet();
  assert.deepEqual(first.measurements.charts.map(c => c.unit), ['bikes', 'rides']);
  assert.deepEqual(first.measurements.marks.map(m => [m.label, m.measure, m.outline]), [
    ['Bikes available', 13, 'none'], ['Rides started today', 22, 'none'],
  ]);
  assert.equal(first.descriptions.charts[0].details.total, 20);
  assert.deepEqual(first.descriptions.charts.map(c => [c.viewId, c.marks]), [['rack', 1], ['departures', 1]]);
  assert.equal(await page.getByRole('button').count(), 2);
  const bikes = rack.getByRole('button', { name: 'Bikes available. 13 of 20 bikes.' });
  await rides.getByRole('button', { name: /22 rides.*Above yesterday.*18 rides/ }).waitFor();
  assert.equal(await rack.locator('button [aria-hidden=true] > svg').count(), 10);
  assert.equal(await rack.getByRole('img').count(), 0);
  await rack.getByText(/Icon array.*13 of 20 bikes/).waitFor();
  const session = await page.context().newCDPSession(page);
  const tree = await session.send('Accessibility.getFullAXTree');
  assert.deepEqual(tree.nodes.filter(n => n.role.value === 'button').map(n => n.description?.value), [
    'One square represents two bikes.', 'Both days include rides up to the selected hour.',
  ]);
  await session.detach();
  assert.ok(await fits());

  await station('7 am').focus();
  await page.keyboard.press('Tab');
  assert.ok(await focused(bikes));
  await page.keyboard.press('Enter');
  assert.equal(await bikes.getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Tab');
  assert.ok(await focused(rack.locator('summary')));
  await page.keyboard.press('Enter');
  const table = rack.getByRole('table', { name: /Bikes available/ });
  await table.getByRole('columnheader', { name: /bikes/ }).waitFor();
  assert.deepEqual(await cells(rack), ['Bikes available', '13', 'selected']);
  const selected = (await packet()).measurements;
  assert.equal((selected.marks ?? selected.changes).find(m => m.label === 'Bikes available').outline, 'selected');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Space');
  assert.ok(await focused(bikes));
  assert.equal(await bikes.getAttribute('aria-pressed'), 'false');
  assert.deepEqual(await cells(rack), ['Bikes available', '13', 'none']);

  await station('7 am').focus();
  await page.keyboard.press('ArrowRight');
  await rides.getByRole('button', { name: /35 rides.*Equal to yesterday/ }).waitFor();
  await page.keyboard.press('ArrowRight');
  await rack.getByRole('button', { name: /0 of 20 bikes/ }).waitFor();
  const announcement = text => rack.locator('[role=status][aria-live=polite]')
    .filter({ hasText: text }).waitFor({ state: 'attached' });
  await announcement(/\b0 bikes/);
  assert.equal((await rack.getByRole('status').textContent()).match(/Bikes available/g)?.length, 1);
  assert.ok(await focused(station('9 am')));
  assert.deepEqual(await cells(rack), ['Bikes available', '0', 'none']);
  const zero = (await packet()).measurements;
  assert.equal((zero.marks ?? zero.changes).find(m => m.label === 'Bikes available').measure, 0);
  await rides.getByRole('button', { name: /47 rides.*Below yesterday.*51 rides/ }).waitFor();

  await page.setViewportSize({ width: 320, height: 680 });
  await rides.locator('summary').click();
  await page.locator('.context summary').click();
  assert.ok(await fits());
  await station('10 am').check();
  await rack.getByText(/Value unavailable/).waitFor();
  await page.locator('.context summary').filter({ hasText: 'Unavailable' }).waitFor();
  await announcement(/unavailable/i);
  assert.equal(await rack.locator('button, table').count(), 0);
  assert.equal(await page.locator('.context pre').count(), 0);
  assert.deepEqual(await cells(rides), ['Rides started today', '53', 'none']);
  await rides.getByRole('button').click();
  assert.deepEqual(await cells(rides), ['Rides started today', '53', 'selected']);
  await station('7 am').check();
  await packet();
  await announcement(/13 of 20 bikes/);
  await rack.locator('summary').click();
  assert.deepEqual(await cells(rack), ['Bikes available', '13', 'none']);
  assert.deepEqual(await cells(rides), ['Rides started today', '22', 'none']);
  assert.ok(await fits());
  assert.deepEqual(errors, []);
  console.log(browser.version(), url.protocol, 'validated two shared marks, keyboard focus, comparison, polite update, zero, missing and recovery at 1120 and 320 px.');
} finally {
  await browser.close();
}
