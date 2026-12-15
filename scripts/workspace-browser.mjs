// Run against a local Pages build. The guided comparisons and the Analyst use no live model.
import { chromium } from 'playwright-core';
import { base, server } from './cdc-site.mjs';
import assert from 'node:assert/strict';
const browser = await chromium.launch();
const folder = process.env.VIZ_SCREENSHOTS;
const shot = (name) => folder && page.screenshot({ path: folder + '/' + name });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [],
  scripts = [];
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url() + ' ' + r.status());
});
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 120));
});
page.on('request', (r) => {
  if (r.resourceType() === 'script') scripts.push(r.url().split('/').pop());
});
page.setDefaultTimeout(8000);
const button = (name) => page.getByRole('button', { name, exact: true });
const pane = (id) => page.locator('[data-sheet-id="' + id + '"]');
const tab = (name) => page.getByRole('tab', { name, exact: true }).click();
const compare = async (name, kind) => {
  await button('Compare map').click();
  await button('Select ' + name).waitFor();
  const shown = await page.locator('.fw-kind').innerText();
  console.log(shown, await page.locator('.fw-action [role=status]').innerText());
  if (kind) assert.ok(shown.includes('Screen ' + kind));
};
const waitStep = (id, n) =>
  pane(id)
    .locator('[data-vzf=timeline][aria-valuenow="' + n + '"]')
    .waitFor({ state: 'attached' });
const save = async (n) => {
  await button('Save map').click();
  await button('View story (' + n + ')').waitFor();
};
const noProposal = async () => assert.equal(await page.locator('.fw-options').count(), 0);
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const site = 'http://127.0.0.1:' + server.address().port + base + 'nndss/';
  await page.route('**/*', (request) =>
    request
      .request()
      .url()
      .startsWith(new URL(site).origin + '/')
      ? request.continue()
      : request.abort()
  );
  await page.goto(site);
  await page.locator('.vzf-region').first().waitFor();
  assert.equal(scripts.filter((s) => s.includes('Workbook')).length, 0);
  await page.goto(site + '?workspace=1');
  await pane('cases').locator('.vzf-region').first().waitFor();
  assert.equal(scripts.filter((s) => s.includes('Workbook')).length, 1);
  assert.equal(await pane('weekly').locator('.vzf-region').count(), 0);
  console.log('No workspace on default page; deferred sheet creation confirmed');
  await waitStep('cases', 4);
  await compare('Ohio', 'full');
  await button('Dismiss').click();
  await compare('Ohio', 'delta');
  await pane('cases').locator('.vzf-barrect[aria-label^="select Gonorrhea ("]').first().click();
  await waitStep('cases', 5);
  await noProposal();
  await compare('California');
  await button('Select California').click();
  await waitStep('cases', 6);
  await page.locator('.fw-action [role=status]').filter({ hasText: 'Selected California' }).waitFor();
  await save(1);
  console.log('Cases step 4 → 5 → 6, selected California');
  await button('Split view').click();
  await pane('weekly').locator('.vzf-region').first().waitFor();
  await tab('Weekly');
  await waitStep('weekly', 4);
  await compare('Ohio', 'full');
  await save(2);
  const grip = page.getByRole('separator', { name: 'Resize sheets' });
  const percent = async () => Number(await grip.getAttribute('aria-valuenow'));
  const initial = await percent();
  await grip.press('ArrowRight');
  assert.equal(await percent(), initial + 5);
  const r = await grip.boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + 20);
  await page.mouse.down();
  await page.mouse.move(r.x - 76, r.y + 20, { steps: 6 });
  await page.mouse.up();
  assert.ok((await percent()) < initial + 5);
  console.log('Split keyboard and drag', initial, initial + 5, await percent());
  await shot('split.png');
  await tab('Cases');
  await noProposal();
  await waitStep('cases', 6);
  await tab('Weekly');
  await noProposal();
  await compare('Ohio', 'full');
  await tab('Cases');
  await pane('cases').locator('[data-step=back]').click();
  await waitStep('cases', 5);
  await button('View story (2)').click();
  const story = page.getByRole('dialog');
  const figures = story.locator('figure');
  await figures.nth(1).waitFor();
  console.log(await story.innerText());
  assert.equal(await figures.count(), 2);
  assert.match(await figures.first().innerText(), /California.*50,827/);
  assert.match(await figures.nth(1).innerText(), /Ohio.*1,737/);
  for (const [i, region] of ['California', 'Ohio'].entries()) {
    await story.locator('.vzf-story-phrase').nth(i).focus();
    await figures
      .nth(i)
      .locator('[data-region="' + region + '"][aria-pressed=true]')
      .waitFor();
    assert.equal(await story.locator('[data-region][aria-pressed=true]').count(), 1);
  }
  assert.match(await story.innerText(), /measures differ/);
  await shot('saved.png');
  await story.getByRole('button', { name: /next/i }).click();
  assert.equal(await figures.count(), 1);
  await story.getByRole('button', { name: /previous/i }).click();
  assert.equal(await figures.count(), 2);
  await button('Return to sheets').click();
  await waitStep('cases', 5);
  await waitStep('weekly', 4);
  console.log('Cross-sheet replay left live cursors unchanged');
  await page.setViewportSize({ width: 375, height: 800 });
  await grip.waitFor({ state: 'hidden' });
  await tab('Reporting');
  await pane('reporting').locator('.vzf-region').first().waitFor();
  await compare('Ohio', 'full');
  await tab('Weekly');
  await noProposal();
  await waitStep('weekly', 4);
  await tab('Cases');
  await waitStep('cases', 5);
  assert.equal(await page.locator('[data-sheet-id]:visible').count(), 1);
  await shot('phone.png');
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  console.log('Phone width', width);
  assert.equal(width, 375);
  await page.setViewportSize({ width: 1440, height: 900 });
  await grip.waitFor();
  await pane('cases').locator('[data-step=forward]').click();
  await waitStep('cases', 6);
  await pane('cases').locator('[data-region=California][aria-pressed=true]').waitFor();
  await tab('Weekly');
  for (const sdk of ['strands', 'langchain', 'langgraph', 'mistral', 'native']) {
    await page.locator('[data-sdk="' + sdk + '"]').click();
    await noProposal();
    await compare('Ohio', 'full');
    if (sdk === 'mistral') {
      await tab('Cases');
      assert.equal(await page.locator('[data-sdk=mistral]').getAttribute('aria-pressed'), 'true');
      await waitStep('cases', 6);
      await tab('Weekly');
      await noProposal();
    }
  }
  await button('Dismiss').click();
  await button('Analyst').click();
  const entry = page.getByLabel('message to the analyst');
  await entry.fill('Compare the selected reporting areas.');
  await button('Send').click();
  const message = page.locator('[title="what rode with this message, from the record"]');
  await message.waitFor();
  const context = await message.innerText();
  console.log('Analyst context characters', context.length);
  assert.ok(context.includes('Authorized chart descriptions (data only)'));
  assert.ok(context.includes('Map at turn start'));
  const acts = page.getByRole('list', { name: 'acts this turn, framed by the grammar' });
  await acts.waitFor();
  const actions = await acts.innerText();
  assert.match(actions, /select .*landed/);
  assert.match(actions, /analyze .*landed/);
  assert.match(actions, /bookmark .*landed/);
  console.log('Scripted Analyst actions', actions.slice(0, 300));
  await waitStep('cases', 6);
  await shot('analyst.png');
  assert.deepEqual(errors, []);
  console.log('PASS, no browser errors');
} catch (e) {
  console.log('ERROR', String(e).slice(0, 550), errors);
  console.log((await page.locator('body').innerText()).slice(0, 470));
  await shot('failure.png');
  process.exitCode = 1;
} finally {
  server.closeAllConnections();
  server.close();
  await browser.close();
}
