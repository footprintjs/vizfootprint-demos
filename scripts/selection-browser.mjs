import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ executablePath: process.env.VZF_CHROME });
try {
  for (const width of [1280, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 930 } });
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message.slice(0, 180));
    });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 180));
    });
    page.setDefaultTimeout(5000);
    const btn = (name) => page.getByRole('button', { name, exact: true });
    const read = () => page.locator('#picture').evaluate((e) => JSON.parse(e.textContent));
    const step = async (n) => page.getByText('Step ' + n + ' of ' + n, { exact: true }).waitFor();
    const noOverflow = async () =>
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const wait = () =>
      page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const entry = process.argv[2] ?? pathToFileURL('dist/selections/index.html').href;
    await page.goto(entry);
    await step(0);
    const execution = page.getByRole('link', { name: 'Compare chart execution and sampling' });
    if (entry.startsWith('file:')) assert.equal(await execution.count(), 0);
    else assert.equal(await execution.evaluate(a => a.href), new URL('../execution/', page.url()).href);
    const plot = page.locator('.vzf-scatter');
    const dots = plot.locator('.vzf-dot');
    await dots.first().waitFor();
    await wait();
    await noOverflow();
    assert.equal(await dots.count(), 64);
    if (process.env.VIZ_PICTURES)
      await page.screenshot({ path: process.env.VIZ_PICTURES + '/lab-' + width + '.png', fullPage: true });
    const center = async (i) =>
      dots.nth(i).evaluate((e) => {
        const box = e.getBoundingClientRect();
        return [box.x + box.width / 2, box.y + box.height / 2];
      });
    const strategy = page.getByRole('combobox', { name: 'Search' });
    await strategy.selectOption(['grid', 'kd-tree', 'scan'][[1280, 390, 320].indexOf(width)]);
    await step(0);
    await wait();
    const [x, y] = await center(2);
    await page.mouse.click(x, y);
    await step(1);
    const first = (await read()).charts.find((c) => c.viewId === 'latency');
    const rows = first.selections[0].value.values;
    assert(rows.includes('S02') && rows.includes('S03'));
    assert.equal(first.details.recordedPick, 'nearest');
    const change = (await read()).charts.find((c) => c.viewId === 'change');
    assert.equal(change.selections[0].effect, 'filter');
    const palette = page.getByRole('combobox', { name: 'Theme', exact: true });
    const text = page.getByRole('combobox', { name: 'Text', exact: true });
    const color = () => page.locator('.vzf-barrect').first().evaluate(e => getComputedStyle(e).fill);
    const firstColor = await color();
    for (const name of ['slateDark', 'accessibleLight', 'accessibleDark', 'copper']) {
      await palette.selectOption(name);
      await wait();
      const ink = await page.locator('.lab').evaluate((el) => {
        const probe = document.createElement('span');
        probe.style.color = 'var(--vzf-brand)';
        el.append(probe);
        const value = getComputedStyle(probe).color;
        probe.remove();
        return value;
      });
      assert.equal(await color(), ink);
      if (name !== 'slateDark') assert.notEqual(ink, firstColor);
      await step(1);
      assert.deepEqual((await read()).charts.find((c) => c.viewId === 'latency').selections, first.selections);
      await noOverflow();
    }
    await text.selectOption('1.25');
    await wait();
    const sizes = await page.locator('.vzf-tick').evaluateAll(labels => labels.map(e => getComputedStyle(e).fontSize));
    assert(sizes.length > 0 && sizes.every(size => size === '12.5px'));
    await noOverflow();
    if (process.env.VIZ_PICTURES) await page.screenshot({path: process.env.VIZ_PICTURES + '/copper-' + width + '.png',fullPage:true});
    await text.selectOption('1');
    await palette.selectOption('slateLight');
    await wait();
    assert.equal(await color(), firstColor);
    await strategy.selectOption('auto');
    await wait();
    await step(1);
    assert.deepEqual((await read()).charts.find((c) => c.viewId === 'latency').selections, first.selections);
    await btn('radius').click();
    await wait();
    assert.equal(await page.locator('#packet').evaluate((e) => JSON.parse(e.textContent).kind), 'delta');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 9, y + 4, { steps: 4 });
    await step(1);
    await page.mouse.up();
    await step(2);
    const latest = async () => (await read()).charts.find((c) => c.viewId === 'latency');
    assert.deepEqual((await latest()).selections[0].value.values, ['S02', 'S03']);
    await page.getByText('2 rows selected by radius', { exact: true }).waitFor({ state: 'attached' });
    await btn('lasso').click();
    const [a, b] = await center(5);
    await page.mouse.move(a - 8, b - 8);
    await page.mouse.down();
    for (const [dx, dy] of [
      [8, -8],
      [8, 8],
      [-8, 8],
      [-8, -8],
    ])
      await page.mouse.move(a + dx, b + dy, { steps: 4 });
    await page.mouse.up();
    await step(3);
    const result = await latest();
    assert.equal(result.details.recordedPick, 'lasso');
    assert(result.selections[0].value.values.includes('S06'));
    await btn('Back').click();
    await page.getByText('Step 2 of 3', { exact: true }).waitFor();
    assert.equal((await latest()).details.recordedPick, 'radius');
    await page.setViewportSize({ width: width === 1280 ? 740 : width + 40, height: 930 });
    await wait();
    assert.deepEqual((await latest()).selections[0].value.values, ['S02', 'S03']);
    await btn('Forward').click();
    await step(3);
    assert.deepEqual((await latest()).selections, result.selections);
    await btn('box').click();
    const keyboard = page.getByRole('slider', { name: /Select by box/ });
    await keyboard.focus();
    await keyboard.press('Space');
    await keyboard.press('ArrowRight');
    await step(3);
    const spoken = await keyboard.getAttribute('aria-valuetext');
    assert.equal(spoken, 'Mark 2 of 64, S02');
    const ax = await page.context().newCDPSession(page);
    const snapshot = await ax.send('Accessibility.getFullAXTree');
    const mark = snapshot.nodes.find(
      (n) => n.role?.value === 'slider' && n.name?.value.startsWith('Select by box'),
    );
    assert.equal(mark.properties.find((p) => p.name === 'valuetext').value.value, spoken);
    await ax.detach();
    await keyboard.press('Escape');
    await step(3);
    await keyboard.press('Space');
    await keyboard.press('ArrowRight');
    await keyboard.press('ArrowRight');
    await keyboard.press('Enter');
    await step(4);
    assert.equal((await latest()).details.recordedPick, 'box');
    await btn('Clear').click();
    await step(5);
    assert.equal((await latest()).selections.length, 0);
    await btn('Live data').click();
    // Suspense can keep the old chart mounted while the live example downloads.
    await btn('Send later update first').waitFor();
    assert.equal((await read()).charts[0].details.sampling, 'bucket-envelope');
    await btn('Send later update first').click();
    await page.getByText(/Waiting for version 1/).waitFor();
    assert.equal((await read()).charts[0].details.missing, 1);
    await btn('Deliver missing update').click();
    await page.getByText(/Version 2 · 0 pending/).waitFor();
    assert.equal((await read()).charts[0].details.version, 2);
    await page.getByRole('combobox', { name: /Sampling/ }).selectOption('lttb');
    await wait();
    assert.equal((await read()).charts[0].details.sampling, 'lttb');
    await noOverflow();
    const signal = page.getByRole('slider', { name: /Latency in milliseconds/ });
    await signal.focus();
    await signal.press('Enter');
    await step(1);
    const initialOutline = (await read()).charts[0].outline;
    assert.deepEqual(initialOutline.values, ['m0']);
    await signal.press('End');
    await signal.press('Enter');
    await step(2);
    assert.notDeepEqual((await read()).charts[0].outline, initialOutline);
    await btn('Back').click();
    await page.getByText('Step 1 of 2', { exact: true }).waitFor();
    assert.deepEqual((await read()).charts[0].outline, initialOutline);
    const sample = page.getByRole('combobox', { name: /Sampling/ });
    await sample.selectOption('minmax');
    await wait();
    assert.equal((await read()).charts[0].details.sampling, 'minmax');
    await sample.selectOption('m4-pixel');
    await wait();
    assert.equal((await read()).charts[0].details.sampling, 'm4-pixel');
    await sample.selectOption('bucket-envelope');
    await wait();
    assert.equal((await read()).charts[0].details.sampling, 'bucket-envelope');
    await page.getByText(/451 missing/).waitFor();
    await btn('Zoom to update').click();
    await page.getByText(/1,201 samples/).waitFor();
    await wait();
    const zoomed = (await read()).charts[0];
    assert.equal(zoomed.details.input, 1201);
    assert.deepEqual(zoomed.channels.x.domain, [4200, 5400]);
    assert.equal(zoomed.outline.values.length, 0);
    await btn('Show full series').click();
    for (const renderer of ['svg', 'canvas', 'webgl']) {
      await page.getByRole('combobox', { name: /Renderer/ }).selectOption(renderer);
      await page.locator('[data-renderer="' + renderer + '"]').waitFor();
      await palette.selectOption('accessibleDark');
      await wait();
      await page.getByText('Step 1 of 2', { exact: true }).waitFor();
      assert.deepEqual((await read()).charts[0].outline, initialOutline);
      await noOverflow();
      if (process.env.VIZ_PICTURES && renderer === 'webgl') {
        await page.screenshot({ path: process.env.VIZ_PICTURES + '/m4-' + width + '.png', fullPage: true });
      }
      await palette.selectOption('slateLight');
    }
    await btn('Time and ranges').click();
    await page.locator('[data-vzf-xy="point"]').first().waitFor();
    assert.equal(await page.locator('[data-vzf-xy="point"]').count(), 9);
    assert((await page.locator('#query').innerText()).includes('10:02 and 10:03'));
    const cmds = () =>
      page.locator('.vzf-line-path').evaluateAll(
        (ps) =>
          ps
            .map((p) => p.getAttribute('d'))
            .join('')
            .match(/M/g)?.length,
      );
    assert.equal(await cmds(), 2);
    await btn('Use linear scale').click();
    assert.equal(await cmds(), 1);
    const before = (await read()).charts.find((c) => c.viewId === 'limits');
    await btn('Widen band').click();
    await wait();
    assert.notDeepEqual(
      (await read()).charts.find((c) => c.viewId === 'limits'),
      before,
    );
    const estimates = page.locator('[data-vzf-xy="point"]');
    await estimates.nth(2).press('Enter');
    await step(1);
    await estimates.nth(7).press('Enter');
    await step(2);
    assert.equal((await read()).charts.find((c) => c.viewId === 'limits').details.selectedX, 7);
    await btn('Back').click();
    await page.getByText('Step 1 of 2', { exact: true }).waitFor();
    assert.equal((await read()).charts.find((c) => c.viewId === 'limits').details.selectedX, 2);
    await noOverflow();
    await btn('Selection').click();
    await step(5);
    // A direct gallery link must open the live example on a fresh mount.
    await page.goto('about:blank');
    await page.goto(entry + '#live');
    await btn('Send later update first').waitFor();
    assert.equal(await btn('Live data').getAttribute('aria-pressed'), 'true');
    assert.equal((await read()).charts[0].details.sampling, 'bucket-envelope');
    await noOverflow();
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({
        width,
        rows,
        lasso: result.selections[0].value.values,
        steps: [5, 2, 2],
        ax: mark.properties.find((p) => p.name === 'valuetext').value.value,
        errors,
      }),
    );
    await page.close();
  }
} finally {
  await browser.close();
}
