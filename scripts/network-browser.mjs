// Walk the three steps of the café network by pointer and by keys, on a desk and on a phone.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const home = process.argv[2] ?? new URL('../dist/network/index.html', import.meta.url).href;
const source = (file) => readFile(new URL(`../web/site/recipes/network/${file}`, import.meta.url), 'utf8');
const browser = await chromium.launch({ executablePath: process.env.VZF_CHROME });
const faults = [];

async function open(address, options) {
  const page = await browser.newPage({ reducedMotion: 'reduce', ...options });
  page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => faults.push(error.message));
  page.on('console', (message) => { if (['error', 'warning'].includes(message.type())) faults.push(message.text()); });
  page.on('request', (request) => { if (new URL(request.url()).origin !== new URL(home).origin) faults.push(`asked for ${request.url()}`); });
  await page.goto(home + address);
  await page.locator('.map').waitFor();

  const steps = page.locator('.history li');
  const at = (text) => page.locator('#at').getByText(text, { exact: true }).waitFor();
  const now = (text) => page.locator('#now').getByText(text, { exact: true }).waitFor();
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const box = (name) => page.locator('.box').filter({ hasText: name.replace(' ', '') });
  const fits = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is wider than the window');
  return {
    page, at, now, press, box, fits,
    question: (text) => page.getByRole('heading', { level: 1, name: text }).waitFor(),
    history: async () => (await steps.allTextContents()).map((text) => text.replace(/^\d+ /, '')),
    marked: (look) => page.locator(`.box.${look}`).evaluateAll((all) => all.map((g) => [...g.querySelectorAll('text:not(.row-name)')].map((t) => t.textContent).join(' ')).sort()),
    code: async () => page.locator('pre').textContent(),
  };
}

const opening = 'Picked Water filter by this page';
const eleven = ['Bread shelf', 'Cake bench', 'Cake stand', 'Coffee machine', 'Dough mixer', 'Drinks bar', 'Lunch tray', 'Oven', 'Sandwich bench', 'Sandwich fridge', 'Tea urn'];

/** An empty place on the map, away from every box and line. */
async function emptySpot(page) {
  return page.locator('.map').evaluate((map) => {
    map.scrollIntoView({ block: 'start' });
    const { left, top, right, bottom } = map.getBoundingClientRect(), room = map.parentElement.getBoundingClientRect();
    const surface = map.querySelector('svg, canvas');
    for (let y = Math.max(top, 0) + 4; y < Math.min(bottom, innerHeight); y += 6) for (let x = Math.max(left, room.left) + 4; x < Math.min(right, room.right); x += 6) {
      // nothing of the picture for a good way around
      const clear = [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16], [11, 11], [-11, 11], [11, -11], [-11, -11]]
        .every(([dx, dy]) => { const hit = document.elementFromPoint(x + dx, y + dy); return hit && surface.contains(hit) && !hit.closest('.box, .line'); });
      if (clear) return { x, y };
    }
    return undefined;
  });
}

try {
  for (const [where, viewport] of [['desk', { width: 1240, height: 900 }], ['phone', { width: 360, height: 740 }]]) {
    // ── 1. Follow the line, by pointer ──
    const one = await open('', { viewport });
    await one.question('The water filter stops. What else stops?');
    assert.deepEqual(await one.history(), [opening]);
    assert(await one.page.getByRole('button', { name: '← Back' }).isDisabled());
    await one.press('What this reaches');
    await one.now('Picked: Water filter. Water filter reaches 11 things.');
    assert.deepEqual(await one.marked('reached'), eleven);
    assert.deepEqual((await one.page.locator('.names li').allTextContents()).sort(), eleven);
    assert.deepEqual(await one.marked('chosen'), ['Water filter']);
    // what is not reached is told by a broken line, not by colour alone
    assert.notEqual(await one.page.locator('.box.faded rect').first().evaluate((rect) => getComputedStyle(rect).strokeDasharray), 'none');
    await one.box('Lunch tray').click();
    await one.now('Picked: Lunch tray. Water filter reaches 11 things.');
    await one.press('What leads here');
    await one.now('Picked: Lunch tray. 22 things lead to Lunch tray.');
    const walked = [opening, 'What Water filter reaches by you', 'Picked Lunch tray by you', 'What leads to Lunch tray by you'];
    assert.deepEqual(await one.history(), walked);
    await one.press('← Back');
    await one.at('Step 3 of 4');
    await one.now('Picked: Lunch tray. Water filter reaches 11 things.');
    await one.press('Forward →');
    await one.at('Step 4 of 4');
    await one.page.getByRole('button', { name: /^2 What Water filter reaches/ }).click();
    await one.at('Step 2 of 4');
    await one.now('Picked: Water filter. Water filter reaches 11 things.');
    assert.deepEqual(await one.marked('reached'), eleven);
    assert.deepEqual(await one.history(), walked);
    // a press on empty space lets go of the things and of the lines, and is one step
    await one.press('Forward →');
    await one.press('Forward →');
    await one.at('Step 4 of 4');
    const spot = await emptySpot(one.page);
    assert(spot, 'the map has no empty place to press');
    await one.page.mouse.click(spot.x, spot.y);
    await one.now('Nothing is picked.');
    assert.deepEqual(await one.history(), [...walked, 'Let go of everything by you']);
    await one.fits();

    // ── 2. Place it: every box moves, and the record does not ──
    await one.press('← Back');
    await one.at('Step 4 of 5');
    const before = await one.history();
    await one.page.getByRole('link', { name: 'Next: Place it →' }).click();
    await one.question('Does moving things change what you found?');
    assert.equal(await one.page.evaluate(() => document.activeElement.tagName), 'H1', 'a new step begins at its question');
    const picture = () => one.page.locator('.map .box').evaluateAll((all) => all.map((g) => { const { x, y } = g.getBoundingClientRect(); const map = g.closest('.map').getBoundingClientRect(); return `${Math.round(x - map.x)},${Math.round(y - map.y)}`; }));
    const pictures = [];
    for (const [i, [title, file]] of [['In layers', 'layers'], ['In a grid', 'grid'], ['By my own function', 'clock']].entries()) {
      await one.press(title);
      await one.page.locator('#moves').getByText(`Moves of the map: ${i}. Steps in the history: 5.`).waitFor();
      await one.now('Picked: Lunch tray. 22 things lead to Lunch tray.');
      assert.deepEqual(await one.marked('chosen'), ['Lunch tray']);
      assert.equal((await one.marked('reached')).length, 22);
      assert.deepEqual(await one.history(), before);
      assert.equal(await one.code(), (await source(`places/${file}.ts`)).trimEnd());
      pictures.push((await picture()).join(' '));
      await one.fits();
    }
    assert.equal(new Set(pictures).size, 3, 'each arrangement places the boxes in its own way');
    // a press in another arrangement is one step more, like any press
    await one.box('Milk jugs').click();
    await one.now('Picked: Milk jugs. 22 things lead to Lunch tray.');
    await one.at('Step 5 of 5');

    // ── 3. Draw it yourself: the same places, presses, keys and words from two tools ──
    await one.page.close();
    const three = await open('#draw', { viewport });
    await three.question('Can I draw it with the tool I know?');
    // where the boxes are, as the D3 drawing tells it. Both tools are handed the same places
    const middles = Object.fromEntries(await three.page.locator('.box').evaluateAll((all) => all.map((g) => [g.textContent, g.getAttribute('transform').match(/[-\d.]+/g).map(Number)])));
    const pressAt = async (name, options) => {
      const [x, y] = middles[name];
      await three.page.locator('.map > svg, .map > canvas').click({ position: { x, y }, ...options });
    };
    await three.press('Let go');
    const told = {};
    for (const [tool, file, element] of [['D3', 'd3', 'svg'], ['Canvas', 'canvas', 'canvas']]) {
      const start = (await three.history()).length;
      await three.press(tool);
      const surface = three.page.locator(`.map > ${element}`);
      await surface.waitFor();
      assert.equal(await three.page.locator('.map > svg, .map > canvas').count(), 1);
      assert.equal(await three.code(), (await source(`drawings/${file}.ts`)).trimEnd());
      const words = [], say = async () => words.push(await three.page.locator('#said [role=status]').textContent());
      await pressAt('Oven');
      await three.now('Picked: Oven.');
      await pressAt('Oven', { modifiers: ['Alt'] });
      await three.now('Picked: Oven. Oven reaches 5 things.');
      const fills = await surface.evaluate((drawn, places) => {
        const pixels = drawn.localName === 'canvas' && drawn.getContext('2d').getImageData(0, 0, drawn.width, drawn.height);
        return Object.entries(places).map(([name, [x, y]]) => {
          if (!pixels) return [name, getComputedStyle([...drawn.querySelectorAll('.box')].find((g) => g.textContent === name).querySelector('rect')).fill];
          const at = 4 * (Math.round((y - 17) * devicePixelRatio) * pixels.width + Math.round((x - 28) * devicePixelRatio));
          return [name, `rgb(${pixels.data.slice(at, at + 3).join(', ')})`];
        });
      }, middles);
      assert.equal(new Set(fills.map(([, fill]) => fill)).size, 3, 'picked, reached and not reached');
      await surface.focus();
      for (const key of ['Home', 'ArrowRight', 'ArrowRight', 'End', 'Enter', 'ArrowLeft', 'Alt+Enter', 'Delete']) {
        await three.page.keyboard.press(key);
        await three.page.waitForTimeout(60);
        await say();
      }
      await three.now('Nothing is picked.');
      told[tool] = { fills, words, history: (await three.history()).slice(start) };
    }
    assert.deepEqual(told.Canvas, told.D3);
    assert(new Set(told.D3.words).size > 4 && told.D3.words.every(Boolean), 'each key says where it is');
    assert.equal(told.D3.history.length, 5);
    await three.fits();
    await three.page.close();

    // ── the keyboard alone, from the first Tab ──
    const keys = await open('#follow', { viewport });
    const tabTo = async (test) => {
      for (let i = 0; i < 40; i++) {
        await keys.page.keyboard.press('Tab');
        if (await keys.page.evaluate(test)) return;
      }
      assert.fail(`the Tab key does not reach ${test}`);
    };
    await tabTo(() => document.activeElement.closest('.map') !== null);
    // the thing the keyboard is on is brought inside the window, also where the map is wider
    for (const [key, name] of [['Home', 'Flour'], ['End', 'Lunch tray']]) {
      await keys.page.keyboard.press(key);
      await keys.page.waitForFunction((words) => {
        const box = [...document.querySelectorAll('.box')].find((g) => g.textContent.endsWith(words));
        const { left, right, top, bottom } = box.querySelector('rect').getBoundingClientRect();
        const room = document.querySelector('.room').getBoundingClientRect();
        return left >= room.left && right <= room.right && top >= 0 && bottom <= innerHeight;
      }, name.replace(' ', ''));
    }
    await keys.page.keyboard.press('Enter');
    await keys.now('Picked: Lunch tray.');
    await tabTo(() => document.activeElement.textContent === 'What leads here');
    await keys.page.keyboard.press('Enter');
    await keys.now('Picked: Lunch tray. 22 things lead to Lunch tray.');
    assert.equal((await keys.history()).length, 3);
    await tabTo(() => document.activeElement.textContent === '← Back');
    await keys.page.keyboard.press('Space');
    await keys.at('Step 2 of 3');
    await tabTo(() => document.activeElement.className === 'next');
    await keys.page.keyboard.press('Enter');
    await keys.question('Does moving things change what you found?');
    await tabTo(() => document.activeElement.textContent === 'In a grid');
    await keys.page.keyboard.press('Enter');
    await keys.page.locator('#moves').getByText('Moves of the map: 1. Steps in the history: 3.').waitFor();
    await keys.page.close();

    console.log(where, 'network follow, place and draw passed by pointer and by keys');
  }

  // every step has an address of its own, and stands in the dark, in a forced theme and in large text
  for (const [address, question] of [['#follow', 'The water filter stops. What else stops?'], ['#place', 'Does moving things change what you found?'], ['#draw', 'Can I draw it with the tool I know?'], ['#nothing', 'The water filter stops. What else stops?']]) {
    for (const [width, colorScheme, forcedColors, text] of [[1240, 'dark', 'none', '100%'], [360, 'light', 'active', '100%'], [1240, 'light', 'none', '200%'], [360, 'dark', 'none', '200%']]) {
      const { page, question: asked, press, now, fits } = await open(address, { viewport: { width, height: 900 }, colorScheme, forcedColors });
      await page.evaluate((size) => { document.documentElement.style.fontSize = size; }, text);
      await asked(question);
      await press('What this reaches');
      await now('Picked: Water filter. Water filter reaches 11 things.');
      await fits();
      assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
      if (forcedColors === 'none') assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), colorScheme === 'dark' ? 'rgb(20, 19, 25)' : 'rgb(251, 250, 248)');
      await page.close();
    }
  }
  console.log('network addresses, dark, forced colours and 200% text passed');
  assert.deepEqual(faults, []);
} finally {
  await browser.close();
}
