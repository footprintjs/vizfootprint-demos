// Walk the page about one bad batch by pointer, by keys and with its scripted agent, on a desk and on a phone.
import assert from 'node:assert/strict';
import { visitor } from './network-page.mjs';

const { open, walkAll } = await visitor(process.argv[2] ?? new URL('../dist/recall/index.html', import.meta.url).href);

const start = 'Station and School have sick guests. Press one of them to see what leads there.';
const says = {
  Station: '4 places lead to Station. Now press School.',
  both: 'Only River field leads to both Station and School. Press it to see who else got its lettuce.',
  River: 'River field reaches 6 shops. Station and School know already, so call Airport, Beach, Hospital and Market.',
};
const story = ['What leads to Station?', 'What leads to School?', 'Who gets what River field sends?'];
const [whence, who] = ['Where does it come from?', 'Who else got it?'];
const working = 'The agent is on its way to the answer.';

async function visit(options) {
  const visited = await open('', options), { page } = visited;
  const place = (name) => page.locator(`[data-node="${name}"] .place`);
  return {
    ...visited, place,
    /** The places that look like this, in the order of the table. */
    looking: (look) => page.locator(`#map .place.${look} > text:not(.note)`).allTextContents(),
    marks: async () => Object.fromEntries(await page.locator('#map .place:has(.leads)').evaluateAll((all) => all.map((one) => [one.querySelector(':scope > text:not(.note)').textContent, one.querySelector('.leads').textContent]))),
    counted: async () => (await page.locator('.cards .vzf-barval').allTextContents()).map(Number),
    lines: () => page.locator('#map .trip.reached').count(),
    stop: page.getByRole('button', { name: 'Stop', exact: true }),
    shelf: (shop) => page.locator('.cards').getByRole('button', { name: `select ${shop} ` }),
  };
}

/** By pointer: the story in three presses, and what else a person can press. */
async function byPointer(viewport) {
  const { page, place, now, at, press, history, fits, looking, marks, counted, lines, shelf } = await visit({ viewport });
  await now(start);
  await at('No step');
  await fits();
  assert.deepEqual([await looking('chosen'), await looking('reached'), await looking('faded'), await marks(), await lines()], [[], [], [], {}, 0]);
  assert.deepEqual(await counted(), [12, 7, 4, 5, 9, 14, 11, 8]);
  assert.deepEqual(await page.locator('#map .place:has(.sick) > text:not(.note)').allTextContents(), ['Station', 'School']);

  await place('Station').click();
  await now(says.Station);
  assert.deepEqual([await looking('chosen'), await looking('reached')], [['Station'], ['Hill field', 'River field', 'Kitchen 1', 'Truck 1']]);
  assert.deepEqual(await marks(), { 'Hill field': '1 of 2', 'River field': '1 of 2', 'Kitchen 1': '1 of 2', 'Truck 1': '1 of 2' });
  assert.equal(await lines(), 4);

  await place('School').click();
  await now(says.both);
  assert.deepEqual([await looking('chosen'), await looking('reached')], [['School'], ['River field', 'Lake field', 'Kitchen 2', 'Truck 2']]);
  // the answer before this one stays on its places as a mark
  assert.deepEqual(await marks(), { 'Hill field': '1 of 2', 'River field': '2 of 2', 'Lake field': '1 of 2', 'Kitchen 1': '1 of 2', 'Kitchen 2': '1 of 2', 'Truck 1': '1 of 2', 'Truck 2': '1 of 2' });
  await page.getByText('On both lists: River field').waitFor();

  await place('River field').click();
  await now(says.River);
  assert.deepEqual([await looking('chosen'), await looking('faded')], [['River field'], ['Hill field', 'Lake field', 'Mill field', 'Kitchen 3', 'Truck 3', 'Park', 'Harbour']]);
  assert.deepEqual(await counted(), [12, 7, 4, 5, 9, 14]);
  await page.getByText('River field reaches 51 boxes in 6 shops. 42 boxes are in shops that do not know yet.').waitFor();
  assert.deepEqual(await history(), story.map((step) => `${step} by you`));

  // the question turned around, asked again to let go, and the steps back
  await press('What leads here');
  await now('Nothing leads to River field. The salad begins there.');
  await press('What leads here');
  await now(start);
  assert.equal(Object.keys(await marks()).length, 7, 'what was found stays when the answer goes');
  for (let step = 4; step > 1; step--) { await press('← Back'); await at(`Step ${step} of 5`); }
  await now(says.both);
  await press('← Back');
  await now(says.Station);
  assert.deepEqual(Object.keys(await marks()), ['Hill field', 'River field', 'Kitchen 1', 'Truck 1'], 'a step back takes away what was found after it');
  assert.equal(await page.getByText('On both lists').count(), 0);
  // a bar asks about its shop, as the shop on the map does, and is marked while the answer stands
  await shelf('Airport').click({ force: true });
  await now('4 places lead to Airport: Hill field, River field, Kitchen 1 and Truck 1.');
  assert.equal(await shelf('Airport').getAttribute('aria-pressed'), 'true');
  await shelf('Airport').click({ force: true });
  await now(start);
  assert.equal(await shelf('Airport').getAttribute('aria-pressed'), 'false');
  // with Shift a second bar asks about its own shop. A drag over several names no one shop, so it asks nothing and lets go of nothing
  await shelf('Airport').click({ force: true });
  await shelf('Hospital').click({ force: true, modifiers: ['Shift'] });
  const hospital = '4 places lead to Hospital: River field, Lake field, Kitchen 2 and Truck 2.';
  await now(hospital);
  const steps = await history(), middle = async (shop) => { const { x, y, width, height } = await shelf(shop).boundingBox(); return [x + width / 2, y + height / 2]; };
  await page.mouse.move(...await middle('Hospital'));
  await page.mouse.down();
  await page.mouse.move(...await middle('Airport'), { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  assert.deepEqual(await history(), steps);
  await now(hospital);
  await fits();
  await page.close();
}

/** With the keyboard alone, from the first Tab. */
async function byKeys(viewport) {
  const { page, now, tabTo, seen, history, stop, isOn } = await visit({ viewport });
  const ring = '#map .vzf-net-ring', key = async (name) => { await page.keyboard.press(name); await page.waitForTimeout(120); };
  const on = (name) => page.locator(`#map [data-node="${name}"] .vzf-net-ring`).count();
  const goTo = async (name) => {
    await key('Home');
    for (let i = 0; i < 40 && !(await on(name)); i++) await key('ArrowDown');
    assert.equal(await on(name), 1, `the arrow keys reach ${name}`);
    await seen(ring);
  };
  await tabTo(() => !!document.activeElement.closest('#map .vzf-net-picture'));
  // every place comes to rest whole in view
  for (const name of ['Hill field', 'Mill field', 'Kitchen 3', 'Truck 1', 'Airport', 'Harbour']) await goTo(name);
  await goTo('Station');
  await key('Enter');
  await now(says.Station);
  await goTo('School');
  await key('Enter');
  await now(says.both);
  await goTo('River field');
  await key('Enter');
  await now(says.River);
  assert(await page.evaluate(() => !!document.activeElement.closest('#map')), 'the keyboard is still on the map');
  await goTo('Kitchen 3');
  await key('Alt+Enter');
  await now('2 places lead to Kitchen 3: Lake field and Mill field.');
  await key('Delete');
  await now(start);
  assert.deepEqual(await history(), [...story, 'What leads to Kitchen 3?', 'Let go'].map((step) => `${step} by you`));
  // a person who cannot see it hears what is drawn
  const told = page.locator('[aria-live]').filter({ hasText: 'River field' });
  await goTo('River field');
  assert.match((await told.allTextContents()).join(' '), /River field, a field, it grows lettuce, it leads to Station and School/);

  // Stop does not vanish from under the keyboard: not when the agent is done, and not when it is pressed
  for (const pressed of [false, true]) {
    await page.reload();
    await now(start);
    await page.getByRole('button', { name: who, exact: true }).focus();
    await page.keyboard.press('Enter');
    await stop.focus();
    if (pressed) await page.keyboard.press('Enter');
    await page.waitForFunction((text) => document.querySelector('#now').textContent !== text, working);
    if (!pressed) await now(says.River);
    assert(await isOn('Stop'), 'the keyboard is still on Stop');
    assert.equal(await stop.getAttribute('aria-disabled'), 'true', 'there is nothing to stop any more');
    await page.keyboard.press('Tab');
    await stop.waitFor({ state: 'detached' });
  }
  await page.close();
}

/** The agent, with its arrow in motion as a visitor sees it. */
async function byAgent(viewport) {
  const { page, now, at, press, twice, place, history, marks, stop, told } = await visit({ viewport, reducedMotion: 'no-preference' });
  await press(whence);
  await now(working);
  await page.getByText('What leads to Station?', { exact: true }).first().waitFor();
  await now(says.both);
  await at('Step 2 of 2');
  assert.equal(await stop.count(), 0);
  // the salad moves along the lit lines for a moment, and then they are still
  await page.waitForFunction(() => document.getAnimations().length === 0);
  await press(who);
  await now(says.River);
  assert.deepEqual(await history(), story.map((step) => `${step} by the agent`));
  // it knows what was found already, and presses no more than it has to
  await press(whence);
  await now(says.both);
  await at('Step 4 of 4');
  // the other question about the same place is not its answer
  await press('Who gets it');
  await now('School sends nothing on. The salad is eaten there.');
  await page.getByText('School sends nothing on, so there is no shelf to show.', { exact: true }).waitFor();
  await press(whence);
  await now(says.both);
  await at('Step 6 of 6');
  // the same question again begins again, and the page says so until the answer is there
  await page.reload();
  await now(start);
  const lines = await told();
  await twice(whence);
  await now(says.both);
  assert.deepEqual(await lines(), [start, working, says.both]);
  assert.equal(await stop.count(), 0);

  // Stop keeps what the agent has done, and a person comes first
  await page.reload();
  await now(start);
  await press(who);
  await at('Step 1 of 1');
  await stop.click();
  await now(says.Station);
  await page.waitForTimeout(1500);
  await at('Step 1 of 1');
  await press(who);
  await at('Step 2 of 2');
  await place('Mill field').click();
  await now('Mill field reaches 3 shops: Market, Park and Harbour.');
  await page.waitForTimeout(1500);
  await at('Step 3 of 3');
  assert.equal((await marks())['River field'], '2 of 2');
  await page.close();
}

/** Dark, a forced theme, large text and small windows: names are whole, columns stand under their headings, and what is lit is told apart. */
async function dressed([width, colorScheme, forcedColors, font]) {
  const where = `${width} ${colorScheme} ${forcedColors} ${font}`;
  const { page, place, now, fits } = await visit({ viewport: { width, height: 900 }, colorScheme, forcedColors, font });
  for (const name of ['Station', 'School', 'River field']) await place(name).click();
  await now(says.River);
  await fits();
  const drawn = await page.locator('#map .place').evaluateAll((all) => all.map((one) => {
    const at = (box) => { const { left, right, top, bottom } = box.getBoundingClientRect(); return { left, right, top, bottom }; };
    const tile = one.querySelector('.tile'), texts = [...one.querySelectorAll(':scope > text')], look = getComputedStyle(tile);
    return { name: texts[0].textContent, look: `${look.fill} ${look.stroke}`, border: parseFloat(look.strokeWidth), className: one.getAttribute('class').split(' ')[1], tile: at(tile), texts: texts.map(at), picture: at(one.querySelector('.picture')), leads: one.querySelector('.leads') && at(one.querySelector('.leads')) };
  }));
  assert.equal(drawn.length, 18);
  for (const { name, tile, texts, picture, leads } of drawn) {
    for (const text of texts) assert(text.left > tile.left && text.right < tile.right && text.top >= tile.top && text.bottom <= tile.bottom, `${where}: ${name} stands whole in its place`);
    assert(texts.every((text) => text.left >= picture.right || text.top >= picture.bottom - 3), `${where}: the picture of ${name} covers no words`);
    if (leads) assert(texts.every((text) => leads.bottom <= text.top + 3 || leads.left >= text.right), `${where}: the mark of ${name} covers no words`);
  }
  const looks = ['chosen', 'reached', 'faded'].map((look) => drawn.find(({ className }) => className === look));
  assert.equal(new Set(looks.map(({ look }) => look)).size, 3, `${where}: the one asked about, its answer and the rest look different`);
  assert(looks[1].border >= 2 * looks[2].border, `${where}: the answer has a thicker border too, for whoever sees no colours`);
  const headings = await page.locator('.kinds li').evaluateAll((all) => all.map((one) => { const { left, right } = one.getBoundingClientRect(); return (left + right) / 2; }));
  for (const [i, name] of ['Hill field', 'Kitchen 1', 'Truck 1', 'Airport'].entries()) {
    const { tile } = drawn.find((one) => one.name === name);
    assert(Math.abs(headings[i] - (tile.left + tile.right) / 2) < 1.5, `${where}: heading ${i} stands over its column`);
  }
  const larger = await page.getByText('The map is larger than its frame').count(), scrolls = await page.locator('.room').evaluate((room) => room.scrollWidth > room.clientWidth + 1);
  assert.equal(larger === 1, scrolls, `${where}: the page says when the map is larger than its frame`);
  if (font === 16 && width >= 360) assert(!scrolls, `${where}: the whole map is in view from side to side`);
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  await page.close();
}

const [desk, phone] = [{ width: 1360, height: 900 }, { width: 390, height: 844 }];
const looks = [[1240, 'dark', 'none', 16], [360, 'light', 'active', 16], [320, 'light', 'none', 16], [768, 'light', 'none', 16], [1240, 'light', 'none', 32], [360, 'dark', 'none', 32]];
await walkAll(Object.fromEntries([
  ...[byPointer, byKeys, byAgent].flatMap((walk) => [[`desk, ${walk.name}`, () => walk(desk)], [`phone, ${walk.name}`, () => walk(phone)]]),
  ...looks.map((look) => [look.join(' '), () => dressed(look)]),
]));
console.log('recall by pointer, by keys and by its agent, on a desk and a phone, dark, forced colours, 200% text and small windows passed');
