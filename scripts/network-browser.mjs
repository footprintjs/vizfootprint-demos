// Walk the three steps of the café network by pointer and by keys, on a desk and on a phone.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const home = process.argv[2] ?? new URL('../dist/network/index.html', import.meta.url).href;
const source = (file) => readFile(new URL(`../web/site/recipes/network/${file}`, import.meta.url), 'utf8');
const browser = await chromium.launch({ executablePath: process.env.VZF_CHROME });
const faults = [];

async function open(address, { font = 16, ...options }) {
  const page = await browser.newPage({ reducedMotion: 'reduce', ...options });
  page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => faults.push(error.message));
  page.on('console', (message) => { if (['error', 'warning'].includes(message.type())) faults.push(message.text()); });
  page.on('request', (request) => { if (new URL(request.url()).origin !== new URL(home).origin) faults.push(`asked for ${request.url()}`); });
  // the size a person sets in the browser, which the page's media queries follow too
  await (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: font, fixed: font } });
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
    lit: () => page.locator('.line.chosen').count(),
    pressed: () => page.locator('.asks [aria-pressed=true]').allTextContents(),
    shown: (text) => page.getByText(text).isVisible(),
    /** What the keyboard is on comes to rest whole in the part of the map that shows, with its ring, and above the bar. */
    seen: (mark) => page.waitForFunction((one) => {
      const [box, room, bar] = [one, '.room', '.bar'].map((each) => document.querySelector(each).getBoundingClientRect());
      return box.left - 4 >= room.left && box.right + 4 <= room.right && box.top >= 4 && box.bottom + 4 <= bar.top;
    }, mark).catch(async (error) => { throw new Error(`${await page.locator(mark).textContent()} is not whole in view`, { cause: error }); }),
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
  for (const [where, viewport] of [['desk', { width: 1240, height: 900 }], ['phone', { width: 360, height: 740 }], ['low phone', { width: 360, height: 560 }]]) {
    // ── 1. Follow the line, by pointer ──
    const one = await open('', { viewport });
    await one.question('The water filter stops. What else stops?');
    assert.deepEqual(await one.history(), [opening]);
    assert(await one.page.getByRole('button', { name: '← Back' }).isDisabled());
    // the thing that is picked is in view, also where the map is wider than the room
    const [picked, room] = [await one.box('Water filter').locator('rect').boundingBox(), await one.page.locator('.room').boundingBox()];
    assert(picked.x >= room.x && picked.x + picked.width <= room.x + room.width, 'the map has moved to the picked thing');
    assert.deepEqual(await one.pressed(), []);
    await one.press('What this reaches');
    await one.now('Picked: Water filter. Water filter reaches 11 things.');
    assert.deepEqual(await one.pressed(), ['What this reaches']);
    assert.deepEqual(await one.marked('reached'), eleven);
    assert.equal(await one.lit(), 15);
    // the answer stays while the pointer rests on a box that has no part in it
    await one.box('Egg pan').hover();
    await one.page.locator('.box.pointed').waitFor();
    assert.deepEqual(await one.marked('reached'), eleven);
    assert.equal(await one.lit(), 15);
    assert.deepEqual((await one.page.locator('.names li').allTextContents()).sort(), eleven);
    assert.deepEqual(await one.marked('chosen'), ['Water filter']);
    // what is not reached is told by a broken line, not by colour alone
    assert.notEqual(await one.page.locator('.box.faded rect').first().evaluate((rect) => getComputedStyle(rect).strokeDasharray), 'none');
    await one.box('Lunch tray').click();
    await one.now('Picked: Lunch tray. Water filter reaches 11 things.');
    assert.deepEqual(await one.marked('reached'), [...eleven.filter((name) => name !== 'Lunch tray'), 'Water filter']);
    assert.deepEqual(await one.pressed(), []);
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
    assert(await one.shown(/^You are at an earlier step/));
    assert.deepEqual(await one.history(), walked);
    // a press on empty space lets go of the things and of the lines, and is one step
    await one.press('Forward →');
    await one.press('Forward →');
    await one.at('Step 4 of 4');
    assert(!await one.shown(/^You are at an earlier step/));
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
    for (const [i, [title, file, names, words]] of [
      ['In layers', 'layers', [], { desk: '', phone: '' }],
      ['In a grid', 'grid', ['Deliveries', 'Stores', 'Bakery', 'Kitchen', 'Coffee', 'bar', 'Counter'], { desk: '7 edges run behind a node.', phone: '7 edges run behind a node.' }],
      ['By my own function', 'clock', ['04:00', '05:00', '06:00', '08:00', '07:00', '11:00', '10:00', '09:00', '13:00'], { desk: '1 edge runs behind a node.', phone: '4 edges run behind a node.' }],
    ].entries()) {
      await one.press(title);
      await one.page.locator('#moves').getByText(`Moves of the map: ${i}. Steps in the history: 5.`).waitFor();
      await one.now('Picked: Lunch tray. 22 things lead to Lunch tray.');
      assert.deepEqual(await one.marked('chosen'), ['Lunch tray']);
      assert.equal((await one.marked('reached')).length, 22);
      assert.deepEqual(await one.history(), before);
      assert.equal(await one.code(), (await source(`places/${file}.ts`)).trimEnd());
      pictures.push((await picture()).join(' '));
      assert.deepEqual(await one.page.locator('.row-name').allTextContents(), names);
      // the chart says how many lines run behind its boxes. Where the map is wider than the room, the page says it above
      const [behind] = await one.page.locator('.map > svg > text').allTextContents();
      assert.equal(behind ?? '', words[where === 'desk' ? 'desk' : 'phone']);
      assert.equal(await one.page.getByText(/run(s)? behind a node/).filter({ visible: true }).count(), behind ? 1 : 0);
      if (behind && where !== 'desk') assert(await one.page.locator('.wider').getByText(behind, { exact: true }).isVisible());
      await one.fits();
    }
    assert.equal(new Set(pictures).size, 3, 'each arrangement places the boxes in its own way');
    // a press in another arrangement is one step more, like any press
    await one.box('Milk jugs').click();
    await one.now('Picked: Milk jugs. 22 things lead to Lunch tray.');
    await one.at('Step 5 of 5');
    // that press began a path of its own, and the first one can be opened again
    await one.press('Go to main');
    await one.now('Nothing is picked.');
    assert.deepEqual(await one.history(), [...walked, 'Let go of everything by you']);
    // Alt and a press asks what a thing reaches. With nothing picked, a walk goes on from where the last one began
    await one.box('Dough mixer').click({ modifiers: ['Alt'] });
    await one.now('Nothing is picked. Dough mixer reaches 7 things.');
    await one.press('What leads here');
    await one.now('Nothing is picked. 4 things lead to Dough mixer.');
    await one.box('Oven').click();
    await one.press('Let go');
    await one.now('Nothing is picked.');
    assert.equal(await one.lit(), 0);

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
    let marks;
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
      // the marks as they are painted now: every box, a line of the walk, its arrow head, and the ring of the keyboard
      const painted = () => surface.evaluate((drawn, { places, line, arrow, ring }) => {
        if (drawn.localName === 'svg') {
          const boxes = [...drawn.querySelectorAll('.box')], of = (node, what) => getComputedStyle(node)[what];
          return {
            fills: Object.keys(places).map((name) => of(boxes.find((g) => g.textContent === name).querySelector('rect'), 'fill')),
            line: of(drawn.querySelector('.line.chosen path'), 'stroke'), arrow: of(drawn.querySelector('.line.chosen polygon'), 'fill'), ring: of(drawn.querySelector('.box.focused rect'), 'stroke'),
          };
        }
        const copy = Object.assign(document.createElement('canvas'), { width: drawn.width, height: drawn.height }).getContext('2d');
        copy.drawImage(drawn, 0, 0);
        const pixels = copy.getImageData(0, 0, drawn.width, drawn.height);
        const at = ([x, y]) => { const i = 4 * (Math.floor(y * devicePixelRatio) * pixels.width + Math.floor(x * devicePixelRatio)); return `rgb(${pixels.data.slice(i, i + 3).join(', ')})`; };
        return { fills: Object.values(places).map(([x, y]) => at([x - 28, y - 17])), line: at(line), arrow: at(arrow), ring: at(ring) };
      }, { places: middles, ...marks });
      await surface.focus();
      await three.page.keyboard.press('Home');
      if (!marks) marks = await surface.evaluate((drawn) => {
        const [path, polygon, ring] = ['.line.chosen path', '.line.chosen polygon', '.box.focused rect'].map((one) => drawn.querySelector(one));
        const half = path.getPointAtLength(path.getTotalLength() / 2), [tip, wing, other] = polygon.points, [x, y] = ring.parentNode.getAttribute('transform').match(/[-\d.]+/g).map(Number);
        // the point of the arrow head is near one wing, beside the line
        return { line: [half.x, half.y], arrow: ['x', 'y'].map((way) => .25 * tip[way] + .6 * wing[way] + .15 * other[way]), ring: [x - ring.width.baseVal.value / 2 - 4, y] };
      });
      const light = await painted();
      assert.equal(new Set(light.fills).size, 3, 'picked, reached and not reached');
      assert.equal(new Set([light.line, light.ring, ...light.fills]).size, 4, 'the line is lit like the picked box, and the ring has a colour of its own');
      await three.page.emulateMedia({ colorScheme: 'dark' });
      await three.page.waitForTimeout(150);
      const dark = await painted();
      assert.notDeepEqual(dark, light);
      await three.page.emulateMedia({ colorScheme: 'light' });
      for (const key of ['Home', 'ArrowRight', 'ArrowRight', 'End', 'Enter', 'Alt+Enter', 'ArrowLeft', 'Alt+Enter', 'Delete']) {
        await three.page.keyboard.press(key);
        await three.page.waitForTimeout(150);
        await say();
        // the box the keyboard is on is whole in view, also when it is only painted
        if (await three.page.locator('.spot').count()) await three.seen('.spot');
      }
      await three.now('Nothing is picked.');
      // the words are gone once a button, the pointer or the other tool has changed what they speak of
      const quiet = () => three.page.locator('#said').getByText('Go to the map with the Tab key').waitFor();
      await surface.focus();
      await three.page.keyboard.press('End');
      await three.page.keyboard.press('Enter');
      await three.page.locator('#said').getByText('Lunch tray. 4 edges in, 0 out. Selected.').waitFor();
      await three.press('Let go');
      await three.now('Nothing is picked.');
      await quiet();
      await surface.focus();
      await three.page.keyboard.press('Home');
      await three.page.locator('#said').getByText('Veg box.').waitFor();
      await pressAt('Oven');
      await three.now('Picked: Oven.');
      await quiet();
      await pressAt('Oven');
      await three.now('Nothing is picked.');
      await surface.focus();
      await three.page.keyboard.press('End');
      await three.page.locator('#said').getByText('Lunch tray.').waitFor();
      await three.press(tool === 'D3' ? 'Canvas' : 'D3');
      await quiet();
      told[tool] = { light, dark, words, history: (await three.history()).slice(start) };
    }
    assert.deepEqual(told.Canvas, told.D3);
    assert(new Set(told.D3.words).size > 4 && told.D3.words.every(Boolean), 'each key says where it is');
    assert.equal(told.D3.history.length, 10);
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
    // Arrow Down goes from box to box. Each comes to rest whole in the room of the map, above the bar
    const here = keys.page.locator('.box[data-here]'), boxed = '.box[data-here] rect:not(.vzf-net-ring)';
    await keys.page.keyboard.press('Home');
    await keys.seen(boxed);
    // a window of another size is a new map, and the keyboard's box stays in view, not the picked one
    for (const wider of [12, 0]) {
      await keys.page.setViewportSize({ ...viewport, width: viewport.width + wider });
      await keys.page.waitForTimeout(150);
      await keys.seen(boxed);
    }
    for (let i = 0; i < 23; i++) {
      await keys.seen(boxed);
      if (await here.filter({ hasText: 'Waterfilter' }).count()) {
        // the answer is whole while the keyboard stays on the box that was asked about
        await keys.page.keyboard.press('Alt+Enter');
        await keys.now('Picked: Water filter. Water filter reaches 11 things.');
        assert.deepEqual(await keys.marked('reached'), eleven);
        assert.equal(await keys.lit(), 15);
        await keys.seen(boxed);
      }
      await keys.page.keyboard.press('ArrowDown');
    }
    await here.filter({ hasText: 'Lunchtray' }).waitFor();
    await keys.page.keyboard.press('Enter');
    await keys.now('Picked: Lunch tray. Water filter reaches 11 things.');
    await keys.seen(boxed);
    await tabTo(() => document.activeElement.textContent === 'What leads here');
    await keys.page.keyboard.press('Enter');
    await keys.now('Picked: Lunch tray. 22 things lead to Lunch tray.');
    assert.equal((await keys.history()).length, 4);
    await tabTo(() => document.activeElement.textContent === '← Back');
    await keys.page.keyboard.press('Space');
    await keys.at('Step 3 of 4');
    await tabTo(() => document.activeElement.className === 'next');
    await keys.page.keyboard.press('Enter');
    await keys.question('Does moving things change what you found?');
    await tabTo(() => document.activeElement.textContent === 'In a grid');
    await keys.page.keyboard.press('Enter');
    await keys.page.locator('#moves').getByText('Moves of the map: 1. Steps in the history: 4.').waitFor();
    await keys.page.close();

    console.log(where, 'network follow, place and draw passed by pointer and by keys');
  }

  // every step has an address of its own, and stands in the dark, in a forced theme and in large text
  for (const [address, question] of [['#follow', 'The water filter stops. What else stops?'], ['#place', 'Does moving things change what you found?'], ['#draw', 'Can I draw it with the tool I know?'], ['#nothing', 'The water filter stops. What else stops?']]) {
    for (const [width, colorScheme, forcedColors, font] of [[1240, 'dark', 'none', 16], [360, 'light', 'active', 16], [1240, 'light', 'none', 32], [360, 'dark', 'none', 32]]) {
      const { page, question: asked, press, now, fits } = await open(address, { viewport: { width, height: 900 }, colorScheme, forcedColors, font });
      await asked(question);
      await press('What this reaches');
      await now('Picked: Water filter. Water filter reaches 11 things.');
      await fits();
      // larger text makes a larger map
      const { width: wide } = await page.locator('.box rect').first().boundingBox();
      assert(font === 32 ? wide > 120 : wide < 100, `a box is ${wide} wide`);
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
