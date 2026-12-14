// SITE_BASE=/ npm run site:build first. Real browser, local server and
// dashboard tools, with the network cut at the model boundary.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { startAnalyst } from './local-analyst/server.mjs';

const requests = [];
let blocker;
const waitForReply = () => {
  const reached = Promise.withResolvers();
  const resume = Promise.withResolvers();
  return { reached, resume };
};
const server = await startAnalyst({
  async provider(body) {
    requests.push(body);
    if (blocker) {
      blocker.reached.resolve();
      await blocker.resume.promise;
      return Response.json({ id: 'retired', role:'assistant', model:body.model, stop_reason:'end_turn',
        content:[{type:'text', text:'Expired screen report'}], usage:{input_tokens:20,output_tokens:4} });
    }
    const first = requests.length % 2;
    const content = first
      ? [{ type: 'tool_use', id: 'read1', name: 'whats_here', input: { of: ['activeSelections', 'selectedRowCount'] } }]
      : [{ type: 'text', text: JSON.stringify({ text: 'I checked the current view.', refs: [] }) }];
    return Response.json({ id: 'turn' + requests.length, model: body.model, role: 'assistant',
      content, stop_reason: first ? 'tool_use' : 'end_turn', usage: { input_tokens: 25, output_tokens: 7 } });
  },
});
const browser = await chromium.launch();
try {
  for (const sdk of ['native', 'strands', 'langchain', 'langgraph', 'mistral']) {
    requests.length = 0;
    const page = await browser.newPage({ viewport: { width: 1440, height: 920 }, serviceWorkers: 'block' });
    page.setDefaultTimeout(9500);
    const failures = [], sends = [], loaded = new Set();
    page.on('pageerror', error => failures.push(error.message));
    page.on('response', response => {
      const path = new URL(response.url()).pathname;
      if (response.status() >= 400) failures.push([response.status(), path]);
      const chunk = /\/frameworks\/chunks\/(\w+)-[^/]+\.mjs$/.exec(path);
      if (chunk) loaded.add(chunk[1]);
    });
    await page.route('**/*', route => {
      const req = route.request(), url = new URL(req.url());
      if (url.origin !== server.origin) { failures.push('External request'); return route.abort(); }
      if (req.method() === 'POST') sends.push([url.pathname, req.headers()['x-cdc-analyst'], Object.hasOwn(req.headers(),'x-api-key')]);
      return route.continue();
    });
    try {
      await page.goto(server.url + '?sdk=' + sdk);
      const frame = page.locator('.framework');
      await frame.getByRole('button', { name: 'Analyst', exact: true }).click();
      const example = page.getByText(/Sending any message runs a fixed example/);
      await example.waitFor();
      await page.getByRole('button', { name: 'Enable live Claude Haiku' }).click();
      await page.getByRole('button', { name: 'Switch to scripted chat' }).waitFor();
      assert.equal(await example.count(), 0);
      assert.equal(sends.length, 0);
      assert.equal(await page.locator('input[type=password]').count(), 0);
      const entry = page.getByLabel('message to the analyst');
      await entry.fill('What is selected?');
      await entry.press('Enter');
      await page.getByText('I checked the current view.', { exact: true }).first().waitFor();
      assert.equal(requests.length, 2);
      assert.match(JSON.stringify(requests[0].messages), /current dashboard pair: map and diseases/);
      assert.match(JSON.stringify(requests[0].messages), /Map at turn start · Pertussis .*displayed weeks.*cases\)/);
      assert.equal(requests[0].model, 'claude-haiku-4-5');
      assert(requests[0].tools.some(t => t.name === 'whats_here'));
      assert.deepEqual(sends, Array(2).fill(['/api/analyst/messages','1',false]));
      const block = requests[1].messages.at(-1).content.find(b => b.type === 'tool_result');
      assert.equal(block.tool_use_id, 'read1');
      assert.equal(JSON.parse(block.content).selectedRowCount, 90300);
      if (sdk !== 'native') assert(loaded.has(sdk), 'Missing adapter ' + sdk);
      await page.locator('.vzf-barrect[aria-label^="select Gonorrhea ("]').click();
      await entry.fill('What about now?');
      await entry.press('Enter');
      await page.getByText('I checked the current view.', { exact: true }).nth(1).waitFor();
      assert.equal(requests.length, 4);
      const changed = requests[3].messages.at(-1).content.find(b => b.type === 'tool_result');
      assert.equal(JSON.parse(changed.content).selectedRowCount, 6020);
      assert.match(JSON.stringify(requests[2].messages), /What is selected/);
      assert.match(JSON.stringify(requests[2].messages), /Map at turn start · Gonorrhea .*displayed weeks.*cases\)/);
      if (sdk === 'native') {
        const picker = frame.getByRole('combobox', { name: 'Chart beside the map' });
        blocker = waitForReply();
        await entry.fill('Explain these bars.');
        await entry.press('Enter');
        try {
          await Promise.race([blocker.reached.promise, new Promise((_, reject) => setTimeout(() => reject(Error('Delayed request missing')), 6000).unref())]);
          await picker.selectOption('weeks');
          await page.locator('[data-chart=weeks] .vzf-line-dot').first().waitFor();
        } finally { blocker.resume.resolve(); }
        await page.getByText(/dashboard changed/i).first().waitFor();
        assert.equal(await page.getByText('Expired screen report').count(), 0);
        blocker = undefined;
        requests.length = 0;
        await entry.fill('What is beside the map now?');
        await entry.press('Enter');
        await page.getByText('I checked the current view.', { exact: true }).nth(2).waitFor();
        const question = JSON.stringify(requests[0].messages);
        assert.match(question, /current dashboard pair: map and weeks/);
        assert.doesNotMatch(question, /Expired screen report|Explain these bars/);
      }
      await page.getByRole('button', { name: 'Switch to scripted chat' }).click();
      await page.getByRole('button', { name: 'Enable live Claude Haiku' }).waitFor();
      await example.waitFor();
      assert.equal(await page.getByText('I checked the current view.', { exact: true }).count(), 0);
      assert.deepEqual(failures, []);
      console.log('PASS', sdk, '· two turns · 90,300 → 6,020 cells · consent and reset · isolated provider');
    } catch (error) {
      console.error(sdk, failures, sends, 'Received', requests.length, 'model requests');
      console.error((await page.locator('body').innerText()).slice(-1300));
      throw error;
    } finally { await page.close(); }
  }
} finally {
  await browser.close();
  await server.close();
}
