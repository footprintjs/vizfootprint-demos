import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';
import { exercise } from './contracts.mjs';

const home = 'https://static.invalid/projects/maps/';
const moduleRoot = home + 'cdc-sdk/';
const build = new URL('../dist/', import.meta.url);
const browser = await chromium.launch({ headless: true });
try {
  for (const framework of ['strands', 'langchain', 'langgraph', 'mistral']) {
    const page = await browser.newPage();
    const requests = [];
    const errors = [];
    const files = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route('**/*', async route => {
      const url = route.request().url();
      if (url === home) {
        return route.fulfill({
          contentType: 'text/html', body: '<!doctype html><title>Static tool dispatch</title><svg><rect id="m1" data-revision="r1" /></svg>',
          headers: { 'Content-Security-Policy': "default-src 'none'; script-src 'self'" },
        });
      }
      const path = url.slice(moduleRoot.length);
      if (!url.startsWith(moduleRoot) || !/^(?:chunks\/)?[a-zA-Z0-9_.-]+\.mjs$/.test(path)) {
        errors.push('Unexpected network request');
        return route.abort();
      }
      const body = await readFile(new URL(path, build));
      files.push({ path, raw: body.length, gzip: gzipSync(body).length });
      requests.push(path);
      return route.fulfill({ contentType: 'text/javascript', body });
    });
    await page.goto(home);
    const initial = await page.evaluate(async () => {
      const sdk = await import('./cdc-sdk/index.mjs');
      return typeof sdk.runTool;
    });
    assert.equal(initial, 'function');
    const first = files.length;
    const checks = await page.evaluate(exercise, framework);
    assert.equal(checks, 25);
    const vendor = /^chunks\/(strands|langchain|langgraph|mistral)-/;
    assert.ok(!requests.slice(0, first).some(path => vendor.test(path)));
    assert.deepEqual(requests.filter(path => vendor.test(path)).map(path => path.match(vendor)[1]), [framework]);
    assert.deepEqual(errors, []);
    const totals = entries => entries.reduce((a, e) => ({ raw: a.raw + e.raw, gzip: a.gzip + e.gzip }),
      { raw: 0, gzip: 0 });
    console.log(JSON.stringify({ framework, checks, requests, first: totals(files.slice(0, first)), total: totals(files) }));
    await page.close();
  }
} finally {
  await browser.close();
}
