// Walk the page about one install by pointer, by keys and with its scripted agent, on a desk and on a phone.
import assert from 'node:assert/strict';
import { visitor } from './network-page.mjs';

const { open, walkAll } = await visitor(process.argv[2] ?? new URL('../dist/install/index.html', import.meta.url).href);

const all = 'axios and 25 more: 3,222.9 KB or more. Press a box to see what is in it.';
const formData = 'form-data and 19 more: 571.7 KB or more. The 19 are only here because of form-data.';
const first = ['axios', 'follow-redirects', 'form-data +19', 'https-proxy-agent +3'];
const inGetIntrinsic = ['call-bind-apply-helpers', 'es-define-property', 'es-errors', 'es-object-atoms', 'es-set-tostringtag', 'function-bind', 'get-intrinsic', 'get-proto +1', 'gopd', 'has-symbols', 'hasown', 'math-intrinsics'];
const inFormData = ['asynckit', 'axios', 'combined-stream +1', 'es-set-tostringtag +11', 'form-data', 'function-bind', 'hasown', 'mime-types +1'];
const [why, room, oldest] = ['Why is math-intrinsics here?', 'What takes the most room, after axios itself?', 'Which one is the oldest?'];
const answers = {
  [why]: 'axios needs form-data, which needs es-set-tostringtag, which needs get-intrinsic, which needs math-intrinsics. Nothing else here needs it.',
  [room]: 'mime-db, with 205.5 KB, of the 23 that state a size. axios needs form-data, which needs mime-types, which needs mime-db.',
  [oldest]: 'delayed-stream, from 30 April 2015. axios needs form-data, which needs combined-stream, which needs delayed-stream.',
};

async function visit(address, options) {
  const visited = await open(address, options), { page } = visited;
  const node = (name) => page.locator(`[data-node="${name}"]`), larger = page.getByText('The map is larger than its frame: move it to see the rest.');
  return {
    ...visited, node, larger,
    year: (year) => page.locator('#years').getByRole('button', { name: `select ${year} ` }),
    /** Which boxes stand on the map. Every name in them is whole. */
    boxes: async (...expected) => {
      await page.waitForFunction((count) => document.querySelectorAll('#map [data-node]').length === count, expected.length);
      assert.deepEqual((await page.locator('#map [data-node]').evaluateAll((drawn) => drawn.map((box) => box.dataset.node))).sort(), [...expected].sort());
      assert.deepEqual((await page.locator('.vzf-net-box-name').allTextContents()).sort(), expected.map((box) => box.replace(/ \+\d+$/, '')).sort(), 'every name is whole');
    },
    about: (name) => page.getByRole('heading', { level: 2, name, exact: true }).waitFor(),
    counted: async () => (await page.locator('#years .vzf-barval').allTextContents()).map(Number),
    /** The chart says of which packages it counts the years. */
    countsOf: (scope) => page.locator('#years').getByLabel(` · ${scope} · 2015 to 2026`).waitFor(),
    /** The look of the boxes that match what is picked, and of those that do not. */
    looks: () => page.locator('#map .vzf-net-nodes .vzf-net-body').evaluateAll((bodies) => bodies.map((body) => {
      const [ground, name] = ['ground', 'name'].map((part) => getComputedStyle(body.querySelector(`.vzf-net-box-${part}`)));
      return { name: body.querySelector('.vzf-net-box-name').textContent, faded: body.classList.contains('vzf-dim'), border: ground.stroke, letters: name.fill, seenThrough: getComputedStyle(body).opacity };
    })),
  };
}

/** By pointer: in, one package, a year, and out again. */
async function byPointer(where, viewport) {
  const { page, node, now, at, press, boxes, about, larger, year, counted, countsOf, looks, history, fits, inFrame } = await visit('', { viewport });
  await now(all);
  await at('No step');
  await boxes(...first);
  await about('axios');
  await fits();
  assert.equal(await larger.count(), viewport.width < 900 ? 1 : 0, `${where}: the page says when the map is larger than its frame`);
  assert.deepEqual(await counted(), [1, 1, 0, 0, 1, 2, 0, 3, 1, 7, 5, 5]);

  await node('form-data +19').click();
  await now(formData);
  await boxes(...inFormData);
  await about('form-data');
  // on a phone it comes to the middle, and does not begin outside the frame
  await inFrame('form-data');
  await countsOf('what is on the map');
  // axios stands beside the box and is not in it, so it has no share of it
  assert.deepEqual(await page.locator('#map .outside .vzf-net-box-name').allTextContents(), ['axios']);
  assert.equal(await page.locator('#map .whole').count(), inFormData.length - 1);
  assert.deepEqual(await counted(), [1, 1, 0, 0, 1, 0, 0, 2, 1, 7, 4, 3]);

  await node('hasown').click();
  await page.locator('#now').getByText(/^hasown: 10\.3 KB in \d+ files\. It is only here because of form-data\.$/).waitFor();
  await about('hasown');
  assert.deepEqual((await counted()).filter(Boolean), [1]);
  await countsOf('hasown');
  await press('← Back');
  await now(formData);
  await at('Step 1 of 2');
  await press('Forward →');
  await about('hasown');
  // the box is open already, so its press lets go of the package in it
  await node('hasown').click();
  await now(formData);

  await year(2015).click({ force: true });
  await at('Step 4 of 4');
  const seen = await looks(), lit = seen.filter(({ faded }) => !faded), rest = seen.filter(({ faded }) => faded);
  assert.deepEqual(lit.map(({ name }) => name), ['combined-stream'], 'the box that holds the one package of that year');
  assert.equal(rest.length, inFormData.length - 1);
  for (const one of rest) assert(one.border !== lit[0].border && one.letters !== lit[0].letters && one.seenThrough === '1', `${one.name} steps back, and can still be read`);
  await year(2015).click({ force: true });
  await at('Step 5 of 5');
  assert(!(await looks()).some(({ faded }) => faded));

  await page.locator('#map').getByRole('button', { name: 'All' }).click();
  await now(all);
  await boxes(...first);
  assert.deepEqual(await history(), ['Opened form-data +19', 'Picked hasown', 'Let go of hasown', 'Lit what is from 2015', 'Let go of the year', 'Went to the first map'].map((step) => `${step} by you`));
  await fits();
  await page.close();
}

/** With the keyboard alone, from the first Tab. */
async function byKeys(where, viewport) {
  const { page, now, at, about, boxes, tabTo, seen, press } = await visit('', { viewport });
  const ring = '#map .vzf-net-ring', key = async (name) => { await page.keyboard.press(name); await page.waitForTimeout(120); };
  /** Arrow Down goes from box to box. Each one comes to rest whole in the frame, above the bar. */
  const goTo = async (name, count) => {
    await key('Home');
    await seen(ring);
    for (let i = 1; i < count && !(await page.locator(`#map [data-node="${name}"] .vzf-net-ring`).count()); i++) { await key('ArrowDown'); await seen(ring); }
    assert.equal(await page.locator(`#map [data-node="${name}"] .vzf-net-ring`).count(), 1, `the arrow keys reach ${name}`);
  };
  await tabTo(() => document.activeElement.textContent === 'Which one is the oldest?');
  await tabTo(() => !!document.activeElement.closest('#map .vzf-net-picture'));
  for (const name of first) await goTo(name, first.length);
  // to a box, into it, and to a package in it
  await goTo('form-data +19', first.length);
  await key('Enter');
  await now(formData);
  await boxes(...inFormData);
  assert(await page.evaluate(() => !!document.activeElement.closest('#map')), 'the keyboard is still on the map');
  await goTo('function-bind', inFormData.length);
  await goTo('asynckit', inFormData.length);
  await key('Enter');
  await about('asynckit');
  await key('Delete');
  await now(formData);
  // the page speaks of form-data again, which on a phone stands outside the frame. What the keyboard is on comes first
  await seen(ring);
  await key('Alt+ArrowUp');
  await now(all);
  await at('Step 4 of 4');
  // a question leaves the keyboard on its button
  await page.getByRole('button', { name: oldest }).focus();
  await page.keyboard.press('Enter');
  await now(answers[oldest]);
  assert.equal(await page.evaluate(() => document.activeElement.textContent), oldest);
  await press('← Back');
  await page.locator('#now').getByText('combined-stream and 1 more').waitFor();
  await page.close();
}

/** The agent, with its arrow in motion as a visitor sees it. */
async function byAgent(where, viewport) {
  const { page, now, at, press, twice, node, about, history, told, inFrame } = await visit('', { viewport, reducedMotion: 'no-preference' });
  const stop = page.getByRole('button', { name: 'Stop', exact: true }), working = page.locator('#now').getByText('The agent is on its way to the answer.');
  let steps = 0;
  for (const [question, presses] of [[why, 4], [oldest, 5]]) {
    await press(question);
    await working.waitFor();
    assert.equal(await page.getByRole('button', { name: question }).getAttribute('aria-pressed'), 'true');
    await now(answers[question]);
    assert.equal(await stop.count(), 0);
    await inFrame(question === why ? 'math-intrinsics' : 'delayed-stream');
    steps += presses;
    await at(`Step ${steps} of ${steps}`);
  }
  assert.deepEqual(await history(), [
    'Opened form-data +19', 'Opened es-set-tostringtag +11', 'Opened get-intrinsic +7', 'Picked math-intrinsics',
    'Lit what is from 2015', 'Went to the first map', 'Opened form-data +19', 'Opened combined-stream +1', 'Picked delayed-stream',
  ].map((step) => `${step} by the agent`));
  // an answer stands while the page is at its step, and no longer
  await press('← Back');
  await page.locator('#now').getByText('combined-stream and 1 more').waitFor();
  await press('Forward →');
  await now(answers[oldest]);

  // Stop keeps what the agent has done
  await press(why);
  await at('Step 10 of 10');
  await stop.click();
  await now(all);
  await page.waitForTimeout(900);
  await at('Step 10 of 10');
  // a person comes first: a press ends the agent's turn, and nothing of it comes after
  await press(room);
  await at('Step 11 of 11');
  await page.locator('#map').getByRole('button', { name: 'All' }).click();
  await at('Step 12 of 12');
  await page.waitForTimeout(900);
  await at('Step 12 of 12');
  await now(all);
  await node('https-proxy-agent +3').click();
  await about('https-proxy-agent');
  // the same question again begins again, and the page says so until the answer is there
  await page.reload();
  await now(all);
  const lines = await told();
  await twice(room);
  await now(answers[room]);
  assert.deepEqual(await lines(), [all, 'The agent is on its way to the answer.', answers[room]]);
  await page.close();
}

/** Dark, a forced theme, a small window and large text: everything fits, and what is lit is told apart. */
async function dressed([width, colorScheme, forcedColors, font]) {
  const { page, node, now, larger, year, looks, fits, boxes } = await visit('', { viewport: { width, height: 900 }, colorScheme, forcedColors, font });
  await node('form-data +19').click();
  await now(formData);
  await boxes(...inFormData);
  await fits();
  // the widest map stands whole in its frame from here on
  assert.equal(await larger.count(), width < 1000 * font / 16 ? 1 : 0, 'a map is larger than its frame only where it has to be');
  await year(2024).click({ force: true });
  await page.waitForFunction(() => document.querySelector('#map .vzf-dim'));
  const seen = await looks(), [lit] = seen.filter(({ faded }) => !faded), [rest] = seen.filter(({ faded }) => faded);
  assert.notEqual(lit.border, rest.border);
  const { width: wide } = await page.locator('.vzf-net-box-ground').first().boundingBox(), { width: frame } = await page.locator('.vzf-net-scroll').boundingBox();
  assert(wide <= frame, `a box is ${wide} wide, and its frame ${frame}`);
  assert(font < 32 || wide > 240, `larger text makes a larger box, and this one is ${wide} wide`);
  // the years stand apart, or on the slant
  const years = await page.locator('#years .vzf-tick').evaluateAll((ticks) => ticks.map((tick) => { const { left, right } = tick.getBoundingClientRect(); return { text: tick.textContent, left, right, slanted: tick.hasAttribute('transform') }; }));
  assert.deepEqual(years.map(({ text }) => text), Array.from({ length: 12 }, (_, i) => String(2015 + i)), 'every year is whole');
  assert(years.every(({ left, slanted }, i) => slanted || !i || left - years[i - 1].right >= 3), 'two years run into each other');
  const middles = await page.locator('#years').getByRole('button').evaluateAll((bars) => bars.map((bar) => { const { left, right } = bar.getBoundingClientRect(); return (left + right) / 2; }));
  assert.equal(middles.length, 12);
  if (font === 16) assert(middles.every((x, i) => !i || x - middles[i - 1] > 23.9), 'each year is wide enough for a finger');
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  if (forcedColors === 'none') assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), colorScheme === 'dark' ? 'rgb(20, 19, 25)' : 'rgb(251, 250, 248)');
  // the map with the longest name
  await node('es-set-tostringtag +11').click();
  await node('get-intrinsic +7').click();
  await boxes(...inGetIntrinsic);
  await fits();
  await page.close();
}

const [desk, phone] = [{ width: 1360, height: 900 }, { width: 390, height: 844 }];
const looks = [[1240, 'dark', 'none', 16], [1280, 'light', 'none', 20], [1000, 'light', 'none', 16], [360, 'light', 'active', 16], [320, 'light', 'none', 16], [1240, 'light', 'none', 32], [360, 'dark', 'none', 32]];
await walkAll(Object.fromEntries([
  ...[byPointer, byKeys, byAgent].flatMap((walk) => [[`desk, ${walk.name}`, () => walk('desk', desk)], [`phone, ${walk.name}`, () => walk('phone', phone)]]),
  ...looks.map((look) => [look.join(' '), () => dressed(look)]),
]));
console.log('install by pointer, by keys and by its agent, on a desk and a phone, dark, forced colours and 200% text passed');
