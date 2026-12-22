// Walk the four steps of the café network by pointer and by keys, on a desk and on a phone.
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
    marked: (look) => page.locator(`.box.${look}`).evaluateAll((all) => all.map((g) => [...g.querySelectorAll('text:not(.row)')].map((t) => t.textContent).join(' ')).sort()),
    code: async () => page.locator('pre').textContent(),
    lit: () => page.locator('.line.chosen').count(),
    pressed: () => page.locator('.asks [aria-pressed=true]').allTextContents(),
    shown: (text) => page.getByText(text).isVisible(),
    /** What the keyboard is on comes to rest whole in the part of the map that shows, with its ring, and above the bar. */
    seen: (mark) => page.waitForFunction((one) => {
      const [box, room, bar] = [one, '.room, .vzf-net-scroll', '.bar'].map((each) => document.querySelector(each).getBoundingClientRect());
      return box.left - 4 >= room.left && box.right + 4 <= room.right && box.top >= 4 && box.bottom + 4 <= Math.min(bar.top, innerHeight);
    }, mark).catch(async (error) => { throw new Error(`${await page.locator(mark).textContent()} is not whole in view`, { cause: error }); }),
  };
}

const opening = 'Picked Water filter by this page';
const eleven = ['Bread shelf', 'Cake bench', 'Cake stand', 'Coffee machine', 'Dough mixer', 'Drinks bar', 'Lunch tray', 'Oven', 'Sandwich bench', 'Sandwich fridge', 'Tea urn'];

/** An empty place on the map, away from every box and line. */
async function emptySpot(page) {
  return page.locator('.map').evaluate((map) => {
    map.scrollIntoView({ block: 'start' });
    const { left, top, right, bottom } = map.getBoundingClientRect(), room = map.querySelector('.vzf-net-scroll').getBoundingClientRect();
    const surface = map.querySelector('.vzf-net-picture');
    for (let y = Math.max(top, 0) + 4; y < Math.min(bottom, innerHeight); y += 6) for (let x = Math.max(left, room.left) + 4; x < Math.min(right, room.right); x += 6) {
      // nothing of the picture for a good way around
      const clear = [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16], [11, 11], [-11, 11], [11, -11], [-11, -11]]
        .every(([dx, dy]) => { const hit = document.elementFromPoint(x + dx, y + dy); return hit && surface.contains(hit) && !hit.closest('.box, .line'); });
      if (clear) return { x, y };
    }
    return undefined;
  });
}

const all = ['No steam', 'The handle is loose', 'The water runs slowly', 'The door does not close', 'Too hot at the back', 'One bulb is out'];
const [noSteam, handle, slowly, door, tooHot] = all;
const departments = ['Bakery', 'Coffee bar', 'Counter', 'Deliveries', 'Kitchen', 'Stores'];

async function goInside(where, viewport) {
  const four = await open('#draw', { viewport }), { page } = four;
  // a visitor who comes with a walk on the map meets the departments all the same
  await four.press('What this reaches');
  await page.getByRole('link', { name: '4 Go inside' }).click();
  await four.question('Something is broken. Where is it, and what does it touch?');
  const frame = page.locator('.vzf-net-scroll'), node = (name) => page.locator(`[data-node="${name}"]`);
  /** What is open, what the list says, and which boxes stand on the map. */
  const is = async (now, title, listed, boxes) => {
    await four.now(now);
    await page.getByRole('heading', { level: 2, name: title, exact: true }).waitFor();
    assert.deepEqual(await page.locator('.faults b').allTextContents(), listed);
    assert.deepEqual((await page.locator('[data-node]').evaluateAll((drawn) => drawn.map((box) => box.dataset.node))).sort(), [...boxes].sort());
    assert.deepEqual((await page.locator('.vzf-net-box-name').allTextContents()).sort(), [...boxes].sort(), 'every name is whole');
  };
  const outside = () => is('All departments.', '6 open faults', all, departments);
  const coffee = ['Bean grinder', 'Coffee machine', 'Counter', 'Milk jugs', 'Stores', 'Tea urn'], stores = ['Bakery', 'Coffee bar', 'Cold room', 'Deliveries', 'Dry store', 'Kitchen', 'Water filter'];
  const inCoffee = () => is('Open: Coffee bar.', '2 open faults: Coffee bar', [noSteam, handle], coffee);
  const inStores = () => is('Open: Stores.', '2 open faults: Stores', [slowly, door], stores);
  const before = [opening, 'What Water filter reaches by you'];
  const legend = page.locator('.vzf-legend'), kind = legend.getByRole('button');
  /** How many lines are drawn as the legend shows a pipe, as it shows what is carried, and as two thin ones for both. */
  const drawn = async () => {
    const [pipe, hand] = await kind.locator('line').evaluateAll((shown) => shown.map((one) => getComputedStyle(one).strokeDasharray));
    const looks = await page.locator('.vzf-net-links .vzf-net-edge').evaluateAll((edges) => edges.map((edge) => (edge.querySelector('.vzf-net-gap') ? 'both' : getComputedStyle(edge.querySelector('path')).strokeDasharray)));
    const count = (look) => looks.filter((one) => one === look).length;
    return { pipe: count(pipe), hand: count(hand), both: count('both') };
  };
  const left = page.getByText('You went back and then did something else.');

  // by pointer: in, across, one thing, a kind of line, back in time by one each, and out by the path
  await outside();
  assert.deepEqual(await four.history(), before);
  assert.deepEqual(await page.locator('[data-node]').evaluateAll((drawn) => Object.fromEntries(drawn.map((box) => [box.dataset.node, [box.querySelector('.vzf-net-box-badge').textContent, box.querySelector('.vzf-net-box-status').textContent]]))), {
    Deliveries: ['0', 'works'], Stores: ['2', 'needs care'], Bakery: ['1', 'needs care'], Kitchen: ['0', 'works'], 'Coffee bar': ['2', 'one stopped'], Counter: ['1', 'needs care'],
  });
  assert.deepEqual(await drawn(), { pipe: 0, hand: 6, both: 2 });
  assert.deepEqual(await legend.locator('text').allTextContents(), ['By pipe', 'Carried by hand', 'several kinds']);
  assert.deepEqual(await kind.locator('text').allTextContents(), ['By pipe', 'Carried by hand']);
  await node('Coffee bar').click();
  await inCoffee();
  await node('Stores').click();
  await inStores();
  await node('Cold room').click();
  await is('Open: Stores. Picked: Cold room.', '1 open fault: Cold room', [door], stores);
  // a press on the legend picks the lines of one kind. The faults stay
  assert.deepEqual(await drawn(), { pipe: 2, hand: 7, both: 0 });
  await kind.filter({ hasText: 'By pipe' }).click();
  await is('Open: Stores. Picked: Cold room. Lines picked: By pipe.', '1 open fault: Cold room', [door], stores);
  assert.equal(await kind.filter({ hasText: 'By pipe' }).getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.vzf-net-links .vzf-selected').count(), 2);
  const pressed = [...before, 'Opened Coffee bar by you', 'Opened Stores by you', 'Picked Cold room by you', 'Picked the lines “By pipe” by you'];
  assert.deepEqual(await four.history(), pressed);
  await four.press('← Back');
  await is('Open: Stores. Picked: Cold room.', '1 open fault: Cold room', [door], stores);
  await four.press('← Back');
  await inStores();
  await four.press('← Back');
  await inCoffee();
  await four.at('Step 3 of 6');
  // the steps ahead still stand in the list, so nothing is said of a path that was left
  assert.equal(await left.count(), 0);
  await four.press('← Back');
  await outside();
  for (let i = 0; i < 2; i++) await four.press('Forward →');
  await inStores();
  assert.deepEqual(await four.history(), pressed);
  const path = page.getByRole('navigation', { name: 'Breadcrumb' });
  assert.deepEqual(await path.getByRole('listitem').allTextContents(), ['All', 'Stores']);
  await path.getByRole('button', { name: 'All' }).click();
  await outside();
  // a press from an earlier step leaves the later ones on a path of their own, named by its last step
  assert.deepEqual(await four.history(), [...pressed.slice(0, 4), 'Went to all departments by you']);
  assert.equal(await left.count(), 1);
  await four.press('Return to “Picked the lines “By pipe””');
  await is('Open: Stores. Picked: Cold room. Lines picked: By pipe.', '1 open fault: Cold room', [door], stores);
  // the walk of the steps before is still theirs
  assert.deepEqual(await page.getByRole('heading', { name: /reaches/ }).count(), 0);
  await page.getByRole('link', { name: '1 Follow the line' }).click();
  await four.now('Picked: Water filter. Water filter reaches 11 things.');
  assert.equal(await page.locator('.box').count(), 23);
  assert.equal(await page.locator('.line').count(), 30);
  await page.close();

  // by keys, from the first Tab
  const keys = await open('#inside', { viewport }), key = async (name) => { await keys.page.keyboard.press(name); await keys.page.waitForTimeout(80); };
  const tabTo = async (test) => {
    for (let i = 0; i < 40; i++) { await key('Tab'); if (await keys.page.evaluate(test)) return; }
    assert.fail(`the Tab key does not reach ${test}`);
  };
  const ringed = '.map .vzf-net-nodes .vzf-net-ring', ring = () => keys.page.locator(ringed).evaluateAll(([one]) => one?.closest('[data-node]').dataset.node);
  /** Go from box to box until the ring is on this one. Each comes to rest whole in the frame, above the bar. */
  const goTo = async (name) => {
    await key('Home');
    for (let i = 0; i < 8; i++) {
      await keys.seen(ringed);
      if (await ring() === name) return;
      await key('ArrowDown');
    }
    assert.fail(`the arrow keys do not reach ${name}`);
  };
  const saying = (text) => keys.page.locator('[role=status], [aria-live]').filter({ hasText: text }).first().waitFor({ state: 'attached' });
  const faultsAre = async (now, title, listed) => {
    await keys.now(now);
    await keys.page.getByRole('heading', { level: 2, name: title, exact: true }).waitFor();
    assert.deepEqual(await keys.page.locator('.faults b').allTextContents(), listed);
  };
  await tabTo(() => document.activeElement.matches('.vzf-net-picture'));
  await goTo('Bakery');
  await saying('Bakery, needs care, 1 open fault, 3 inside, press to open.');
  await key('Enter');
  await faultsAre('Open: Bakery.', '1 open fault: Bakery', [tooHot]);
  await goTo('Stores');
  await key('Enter');
  await faultsAre('Open: Stores.', '2 open faults: Stores', [slowly, door]);
  await goTo('Water filter');
  await key('Enter');
  await faultsAre('Open: Stores. Picked: Water filter.', '1 open fault: Water filter', [slowly]);
  // a lower window: what the keyboard is on stays above the bar
  for (const lower of [90, 0]) {
    await keys.page.setViewportSize({ ...viewport, height: viewport.height - lower });
    await keys.page.waitForTimeout(150);
    await keys.seen(ringed);
  }
  await key('Delete');
  await faultsAre('Open: Stores.', '2 open faults: Stores', [slowly, door]);
  await key('Alt+ArrowUp');
  await faultsAre('All departments.', '6 open faults', all);
  await tabTo(() => document.activeElement.textContent === 'By pipe');
  await key('Enter');
  await faultsAre('All departments. Lines picked: By pipe.', '6 open faults', all);
  // from outside, the two lines that stand for a pipe among others are marked too
  assert.equal(await keys.page.locator('.vzf-net-links .vzf-selected').count(), 2);
  await tabTo(() => document.activeElement.textContent === '← Back');
  await key('Space');
  await faultsAre('All departments.', '6 open faults', all);
  await key('Space');
  await faultsAre('Open: Stores.', '2 open faults: Stores', [slowly, door]);
  assert.deepEqual(await keys.history(), [opening, 'Opened Bakery by you', 'Opened Stores by you', 'Picked Water filter by you', 'Let go of Water filter by you', 'Went to all departments by you', 'Picked the lines “By pipe” by you']);
  // back to the first step and once more: the keyboard stays on the button, which says that there is nothing before
  for (let i = 0; i < 5; i++) await key('Space');
  await keys.at('Step 1 of 7');
  assert.deepEqual(await keys.page.evaluate(() => [document.activeElement.textContent, document.activeElement.getAttribute('aria-disabled')]), ['← Back', 'true']);
  // from a press to the keys: the page has moved on since, and the first key brings the map back
  await key('Alt+ArrowUp');
  await keys.page.locator('[data-node="Coffee bar"]').click();
  await keys.now('Open: Coffee bar.');
  await keys.page.evaluate(() => scrollTo(0, scrollY + document.querySelector('.map').getBoundingClientRect().bottom - 200));
  assert(await keys.page.locator('.vzf-net-scroll').evaluate((frame) => frame.getBoundingClientRect().top < 0), 'the top of the map has left the window');
  await key('Home');
  await keys.seen(ringed);
  await keys.fits();
  await keys.page.close();
}

try {
  for (const [where, viewport] of [['desk', { width: 1240, height: 900 }], ['phone', { width: 360, height: 740 }], ['low phone', { width: 360, height: 560 }]]) {
    // ── 1. Follow the line, by pointer ──
    const one = await open('', { viewport });
    await one.question('The water filter stops. What else stops?');
    assert.deepEqual(await one.history(), [opening]);
    assert(await one.page.getByRole('button', { name: '← Back' }).isDisabled());
    // the thing that is picked is in view, also where the map is wider than the room
    const [picked, room] = [await one.box('Water filter').locator('rect').boundingBox(), await one.page.locator('.vzf-net-scroll').boundingBox()];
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
    const rows = { Deliveries: 4, Stores: 3, Bakery: 3, Kitchen: 4, 'Coffee bar': 4, Counter: 5 }, hours = [4, 4, 5, 5, 6, 5, 4, 8, 7, 6, 8, 11, 10, 7, 6, 7, 6, 8, 9, 9, 9, 11, 13];
    for (const [i, [title, file, names, words]] of [
      ['In layers', 'layers', [], { desk: '', phone: '' }],
      ['In a grid', 'grid', Object.entries(rows).flatMap(([name, n]) => Array(n).fill(name)), { desk: '7 edges run behind a node.', phone: '1 edge runs behind a node.' }],
      ['By my own function', 'clock', hours.map((hour) => `${String(hour).padStart(2, '0')}:00`), { desk: '1 edge runs behind a node.', phone: '' }],
    ].entries()) {
      await one.press(title);
      await one.page.locator('#moves').getByText(`Moves of the map: ${i}. Steps in the history: 5.`).waitFor();
      await one.now('Picked: Lunch tray. 22 things lead to Lunch tray.');
      assert.deepEqual(await one.marked('chosen'), ['Lunch tray']);
      assert.equal((await one.marked('reached')).length, 22);
      assert.deepEqual(await one.history(), before);
      assert.equal(await one.code(), (await source(`places/${file}.ts`)).trimEnd());
      pictures.push((await picture()).join(' '));
      // what a row means stands in each of its boxes, also where the map is wider than its frame
      assert.deepEqual(await one.page.locator('.box .row').allTextContents(), names);
      // the chart says above its map how many lines run behind its boxes, and the count is of what it drew
      const notes = one.page.locator('.vzf-net-notes text');
      assert.equal((await notes.allTextContents()).join(' '), words[where === 'desk' ? 'desk' : 'phone']);
      if (await notes.count()) assert(await notes.evaluate((note) => note.getBoundingClientRect().right <= note.closest('.map').getBoundingClientRect().right), 'the whole sentence shows');
      // on a desk the whole map shows. On a phone it moves sideways, and the page says so
      const wide = await one.page.locator('.vzf-net-scroll').evaluate((frame) => frame.scrollWidth > frame.clientWidth);
      if (where === 'desk') assert(!wide, `${title} is wider than its room`);
      assert.equal(await one.shown('The map is larger than its frame. Move it to see the rest.'), wide);
      await one.fits();
    }
    assert.equal(new Set(pictures).size, 3, 'each arrangement places the boxes in its own way');
    // a press in another arrangement is one step more, like any press
    await one.box('Milk jugs').click();
    await one.now('Picked: Milk jugs. 22 things lead to Lunch tray.');
    await one.at('Step 5 of 5');
    // that press began a path of its own, and the first one can be opened again
    await one.press('Return to “Let go of everything”');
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
        if (await three.page.locator('.spot[data-here]').count()) await three.seen('.spot[data-here]');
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
    // a canvas mixes the colour at an edge, so a painted point may be a hair away from the colour of the style
    const colours = ({ light, dark }) => [light, dark].flatMap(({ fills, line, arrow, ring }) => [...fills, line, arrow, ring]);
    colours(told.Canvas).forEach((painted, i) => {
      const [a, b] = [painted, colours(told.D3)[i]].map((colour) => colour.match(/\d+/g).map(Number));
      assert(a.every((part, at) => Math.abs(part - b[at]) <= 2), `Canvas paints ${a} where D3 paints ${b}`);
    });
    assert.deepEqual([told.Canvas.words, told.Canvas.history], [told.D3.words, told.D3.history]);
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
    // the box rests just above the bar, and a lower window brings the bar up to it
    for (const lower of [90, 0]) {
      await keys.page.setViewportSize({ ...viewport, height: viewport.height - lower });
      await keys.page.waitForTimeout(150);
      await keys.seen(boxed);
    }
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

    // ── 4. Go inside ──
    await goInside(where, viewport);
    console.log(where, 'network follow, place, draw and inside passed by pointer and by keys');
  }

  // every step has an address of its own, and stands in the dark, in a forced theme and in large text
  for (const [address, question] of [['#follow', 'The water filter stops. What else stops?'], ['#place', 'Does moving things change what you found?'], ['#draw', 'Can I draw it with the tool I know?'], ['#inside', 'Something is broken. Where is it, and what does it touch?'], ['#nothing', 'The water filter stops. What else stops?']]) {
    for (const [width, colorScheme, forcedColors, font] of [[1240, 'dark', 'none', 16], [360, 'light', 'active', 16], [1240, 'light', 'none', 32], [360, 'dark', 'none', 32]]) {
      const { page, question: asked, press, now, fits } = await open(address, { viewport: { width, height: 900 }, colorScheme, forcedColors, font });
      await asked(question);
      const goes = address === '#inside', box = page.locator(goes ? '.vzf-net-box-ground' : '.box rect').first();
      if (goes) await page.locator('[data-node="Coffee bar"]').click();
      else await press('What this reaches');
      await now(goes ? 'Open: Coffee bar.' : 'Picked: Water filter. Water filter reaches 11 things.');
      await fits();
      // larger text makes a larger map
      const { width: wide } = await box.boundingBox(), { width: frame } = await page.locator('.vzf-net-scroll').boundingBox().catch(() => ({ width: Infinity }));
      assert(font === 32 ? wide > (goes ? 240 : 120) : wide < (goes ? 200 : 100), `a box is ${wide} wide`);
      if (goes) assert(wide <= frame, `a box is ${wide} wide, and its frame ${frame}`);
      // the notes of the chart stand one under the other
      const notes = await page.locator('.vzf-net-notes text').evaluateAll((all) => all.map((note) => note.getBoundingClientRect()).map(({ top, bottom }) => [top, bottom]));
      for (const [i, [top]] of notes.entries()) if (i) assert(top > notes[i - 1][1] - 4, 'two notes of the chart stand on each other');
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
