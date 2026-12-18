// Opt-in only. Four real, billable classifications per dashboard. Never part of the unit suite.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright-core';
import { haikuProvider } from './local-analyst/provider.mjs';
import { startAnalyst } from './local-analyst/server.mjs';

const dashboards = {
  uae: { compare: 'Which fields of study had the most graduates?', rows: 10, periods: 5,
    first: ['Business & law', '21,224'], changed: ['Business & law', '25,543'],
    unsupported: 'How much did students pay in tuition?' },
  cdc: { compare: 'Which reporting areas had the most reported cases?', rows: 51, periods: 86,
    first: ['Ohio', '1,737'], changed: ['California', '50,827'],
    unsupported: 'What caused the change in these case counts?' },
};
const marks = { bar: '.vzf-barrect', line: '.vzf-line-dot', scatter: '.vzf-dot', histogram: '.vzf-histbar' };
const button = (within, name) => within.getByRole('button', { name, exact: true });
const report = row => console.log(JSON.stringify(row));
const only = process.argv[2];
const sites = only ? [only] : Object.keys(dashboards);
assert.ok(sites.every(site => Object.hasOwn(dashboards, site)), 'Expected uae or cdc');
assert.ok(process.env.ANTHROPIC_API_KEY, 'Set ANTHROPIC_API_KEY for this opt-in test');
const call = haikuProvider(process.env.ANTHROPIC_API_KEY);
delete process.env.ANTHROPIC_API_KEY;

let remaining = 4 * sites.length;
const server = await startAnalyst({ provider: async (body, signal) => {
  assert.ok(remaining-- > 0 && body.tool_choice?.name === 'chart_intent');
  const response = await call(body, signal);
  if (!response.ok) console.error('Anthropic HTTP', response.status);
  return response;
} });

async function checkPage(page, site) {
  const spec = dashboards[site];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(20000);
  await page.goto(site === 'cdc' ? server.url : server.explorerUrl);
  if (site === 'cdc') await button(page, 'Chart ideas').click();
  const ui = page.getByRole('region', { name: 'Chart suggestion' });
  const mode = ui.getByRole('combobox', { name: 'Trend chart' });
  const ask = async (question, expected) => {
    await ui.getByRole('textbox', { name: 'Ask Claude Haiku' }).fill(question);
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url() === server.origin + '/api/chart-intent', { timeout: 65000 }),
      button(ui, 'Suggest chart').click(),
    ]);
    assert.equal(response.status(), 200, 'Local intent endpoint');
    const { intent, model, id, usage } = await response.json();
    const { previous, title } = response.request().postDataJSON();
    report({ site, title, question, previous, expected, intent, model, usage,
      receipt: createHash('sha256').update(id).digest('hex').slice(0, 16) });
    assert.equal(intent, expected);
    await ui.locator('.intent-ask [role=status]').filter({ hasText: intent === 'unsupported'
      ? 'No matching goal' : 'Claude Haiku chose ' + intent + '.' }).waitFor();
  };
  const picture = async (chart, expected) => {
    const source = chart === 'scatter' ? 'consumer' : 'auto';
    const plot = ui.locator('[data-chart="' + chart + '"][data-source="' + source + '"]');
    const drawn = plot.locator('svg ' + marks[chart]);
    await drawn.first().waitFor();
    const count = await drawn.count();
    if (expected) assert.equal(count, expected);
    const rows = await plot.locator('tbody tr').evaluateAll(rows =>
      rows.map(row => Array.from(row.cells, cell => cell.textContent)));
    report({ site, chart, source, marks: count, rows: rows.length, first: rows[0] });
    return rows;
  };

  await ask(spec.compare, 'compare');
  const bars = site === 'cdc' ? 8 : 10;
  const original = await picture('bar', bars);
  assert.equal(original.length, spec.rows);
  assert.deepEqual(original[0], spec.first);
  if (process.env.VIZ_SCREENSHOTS) {
    await ui.locator('svg').first().scrollIntoViewIfNeeded();
    await ui.screenshot({ path: process.env.VIZ_SCREENSHOTS + '/viz-intent-' + site + '.png', animations: 'disabled' });
  }
  if (site === 'cdc') {
    await page.locator('[data-chart="diseases"] .vzf-barrect[aria-label^="select Gonorrhea ("]').press('Enter');
    await ui.getByText('Gonorrhea · 51 reporting areas').waitFor();
  } else {
    const year = page.locator('#graduates').getByRole('slider', { name: 'Graduation year' });
    await year.press('End');
    await year.press('Enter');
    await page.locator('#graduates .stat').filter({ hasText: '69,041 in 2024' }).waitFor();
  }
  const changed = await picture('bar', bars);
  assert.deepEqual(changed[0], spec.changed);
  await ask('How spread out are those totals across ' + (site === 'cdc' ? 'reporting areas?' : 'fields of study?'), 'distribution');
  assert.deepEqual(await picture('histogram'), changed);
  await ask('How did the overall number change over time?', 'trend');
  const series = await picture('line', spec.periods);
  assert.equal(series.length, spec.periods);
  await mode.selectOption('scatter');
  assert.deepEqual(await picture('scatter', spec.periods), series);
  await mode.selectOption('auto');
  await ask(spec.unsupported, 'unsupported');
  assert.deepEqual(await picture('line', spec.periods), series);
  assert.deepEqual(errors, []);
  report({ site, passed: true });
}

let browser;
try {
  browser = await chromium.launch();
  for (const site of sites) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1200 }, reducedMotion: 'reduce' });
    try { await checkPage(page, site); } finally { await page.close(); }
  }
} finally {
  await browser?.close();
  await server.close();
}
