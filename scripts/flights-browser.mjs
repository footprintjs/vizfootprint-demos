// Walk the page about late flights by pointer, by keys and with its scripted agent, on a desk and on a phone.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { visitor } from './network-page.mjs';

const { open, walkAll } = await visitor(process.argv[2] ?? new URL('../dist/flights/index.html', import.meta.url).href);

const start = 'Each dot is an airport. The larger it is, the more flights left there and came in late. Press one.';
const from = (name, late, flew) => `${late} of ${flew} flights from ${name} came in 15 minutes late or more. The lines go to where they flew. Now choose a flight.`;
const SAN = from('San Diego', 115, 317), SEA = from('Seattle', 140, 533), follows = 'The numbers follow the plane from flight to flight.';
/** The day of one plane: four flights, and most of the delay of the last one began on the first. */
const day = ['BNA 05:40 N8910Q', 'DCA 09:05 N8910Q', 'DAL 11:50 N8910Q', 'SAN 13:30 N8910Q'], last = day.at(-1);
const why = 'Why was the 13:30 from San Diego to St. Louis late?';
const origin = 'the 05:40 from Nashville to Washington (DCA) was 56 minutes late. The record names the airline (48 min) and the air traffic system (8 min).';
const because = `81 of 95 minutes came with the plane. Most of it began 3 flights earlier: ${origin}`, third = `72 of 79 minutes came with the plane. Most of it began 2 flights earlier: ${origin}`;
const [several, unknown] = ['Is there always one cause?', 'Does the record always know?'];
const found = {
  [why]: 'Most of it began with the 05:40 to Washington (DCA), 3 flights earlier. The numbers follow the plane.',
  [several]: 'No. This plane was 1 minute late with the 06:00, and 90 minutes late with the 20:45. New minutes came up on all 6 flights after the first.',
  [unknown]: 'No. Here it does not say where most of the delay began. That is so for 1,540 of the 6,859 late flights.',
};
const noon = '30 late flights from San Diego between 12:00 and 16:00';
const working = 'The agent is on its way to the answer.', nothing = 'Find a flight';
/** How many late flights flew between two airports of the map, by the names of their cities, as the file has them. */
const table = JSON.parse(readFileSync(new URL('../data/flights/2026-07-06.json', import.meta.url), 'utf8'));
function between(...names) {
  const [here, there] = names.map((name) => table.airports.filter(([code, city]) => [city, city.replace(/, .*/, ''), `${city.replace(/, .*/, '')} (${code})`].includes(name)).map(([code]) => code));
  return table.flights.filter(([, from, to, day, , late, why]) => day === 0 && late >= 15 && why !== 'turned away' && ((here.includes(from) && there.includes(to)) || (here.includes(to) && there.includes(from)))).length;
}

async function visit(options) {
  const visited = await open('', options), { page } = visited;
  const text = (id) => (words) => page.locator(id).getByText(words, { exact: true }).waitFor();
  const rows = page.locator('ol.late button'), node = (key) => page.locator(`[data-node="${key}"]`);
  return {
    ...visited, rows, node,
    /** The heading beside the map, the answer under it, and how many flights the list speaks of. */
    asks: async (words) => assert.equal(await page.locator('#panel').textContent(), words), answers: text('#answer'), lists: text('h3'),
    flight: (key) => page.locator(`[data-flight="${key}"]`),
    bar: (part) => page.locator('#hours').getByRole('button', { name: `select ${part} ` }),
    /** The flights of the plane that look like this, by their number. */
    looking: async (look) => (await page.locator(`.day .flight.${look} .nth`).allTextContents()).map(Number),
    /** The numbers on the map: those of the answer, and the others. */
    numbers: () => page.locator('#map .nth').evaluateAll((all) => [false, true].map((other) => all.filter((one) => one.classList.contains('other') === other).map((one) => Number(one.textContent)))),
    airport: () => page.locator('#from').inputValue(),
    stop: page.getByRole('button', { name: 'Stop', exact: true }),
    /** The chart of the library says under the map when it could not draw something. Here it can draw all. */
    whole: async () => assert.deepEqual(await page.locator('#map .vzf-net-notes, .day .vzf-net-notes, #hours .vzf-crowded-note').allTextContents(), []),
  };
}

/** By pointer: an airport, a time of day, a flight, and the way back to where its delay began. */
async function byPointer(viewport) {
  const { page, now, at, press, history, fits, whole, rows, node, asks, answers, lists, flight, bar, looking, numbers, airport } = await visit({ viewport });
  await now(start);
  await at('No step');
  await fits();
  await whole();
  await asks(nothing);
  await lists('6,859 late flights. The 50 with the longest delays:');
  assert.equal(await rows.count(), 50);
  assert.equal(await page.locator('#map .dot').count(), 348);

  // three ways to the same flight, and each one narrows the list
  await node('SAN').click();
  await now(SAN);
  await lists('115 late flights from San Diego');
  assert.deepEqual([await airport(), await rows.count()], ['SAN', 115]);
  await bar('12–16').click({ force: true });
  await lists(noon);
  const times = await rows.locator('b:first-child').allTextContents();
  assert.deepEqual(times, [...times].sort(), 'the flights of an airport stand in the order of the day');
  await flight(last).click();
  await asks(why);
  await answers(because);
  await now(follows);
  assert.deepEqual([await numbers(), await looking('reached'), await looking('chosen'), await looking('origin')], [[[1, 2, 3, 4], []], [1, 2, 3], [4], [1]]);
  // on a phone the words under a bar take two lines
  const weights = await page.locator('.day .flight').evaluateAll((all) => all.map((one) => [...new Set([...one.querySelectorAll('.note')].map((note) => getComputedStyle(note).fontWeight))].join()));
  assert.deepEqual(weights, ['600', '400', '400', '400'], 'the flight where most of it began says so in bold');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'panel', 'the button that was pressed is gone, so its answer has the keyboard');
  await whole();
  await fits();

  // the question turned round, and asked about another flight of the same plane
  await press('What came after it?');
  await answers('The page finds no later flight on this day that lost time because of this one.');
  assert.deepEqual([await numbers(), await looking('origin')], [[[4], [1, 2, 3]], []]);
  await now(`${follows} 1, 2 and 3 are not part of the answer.`);
  await node(day[2]).click();
  await asks('Why was the 11:50 from Dallas to San Diego late?');
  await answers(third);
  assert.deepEqual([await numbers(), await looking('reached'), await looking('chosen'), await looking('faded')], [[[1, 2, 3], [4]], [1, 2], [3], [4]]);
  await now(`${follows} 4 is not part of the answer.`);
  await node(day[0]).click();
  await answers('This delay began here. The record names the airline (48 min) and the air traffic system (8 min).');
  await press('What came after it?');
  await answers('The page finds 3 more flights that lost time because the plane came in late. The last of them, the 13:30 from San Diego to St. Louis, was 95 minutes late.');
  const steps = ['Flights from San Diego', 'Flights between 12:00 and 16:00', why, 'What came after the 13:30 from San Diego to St. Louis?', 'Why was the 11:50 from Dallas to San Diego late?', 'Why was the 05:40 from Nashville to Washington (DCA) late?', 'What came after the 05:40 from Nashville to Washington (DCA)?'];
  assert.deepEqual(await history(), steps.map((step) => `${step} by you`));

  // the steps back and forward show the answers again, and the list is as it was left
  for (let step = 6; step >= 3; step--) { await press('← Back'); await at(`Step ${step} of 7`); }
  await asks(why);
  await press('← Back');
  await asks(nothing);
  await lists(noon);
  await press('Forward →');
  await answers(because);
  await press('Back to the list');
  await lists(noon);
  // a press on the airport that is picked lets go of it, and one on the time of day too
  await node('SAN').click();
  await lists('1,740 late flights between 12:00 and 16:00. The 50 with the longest delays:');
  await bar('12–16').click({ force: true });
  await now(start);

  // the record does not always say it, and then the page does not either
  await page.locator('#from').selectOption('DFW');
  await flight('DFW 20:41 N882NN').click();
  await page.getByText('The record stops here: the flight before was only 46 minutes late').waitFor();
  // with a flight on the page, a press on its airport asks for the list again, and one on another airport for that one's
  await node('DFW').click();
  await lists('371 late flights from Dallas/Fort Worth');
  await flight('DFW 20:41 N882NN').click();
  await node('SEA').click();
  await now(SEA);
  await fits();

  // a page that is hidden for a moment has no width. No chart is drawn for that, and it comes back whole
  const widths = () => page.locator('.vzf-chart').evaluateAll((all) => all.map((one) => one.viewBox.baseVal.width)), before = await widths();
  const show = (display) => page.evaluate((way) => { document.body.style.display = way; }, display);
  await show('none');
  await page.waitForFunction((were) => [...document.querySelectorAll('.vzf-chart')].every((one) => !were.includes(one.viewBox.baseVal.width)), before);
  const hidden = await widths();
  assert(hidden.length === 2 && hidden.every((width) => width >= 240), `the charts of a hidden page are ${JSON.stringify(hidden)} wide`);
  await show('');
  await page.waitForFunction((were) => were.every((width) => [...document.querySelectorAll('.vzf-chart')].some((one) => one.viewBox.baseVal.width === width)), before);
  assert.equal(await page.locator('#map .dot').count(), 348);
  await fits();
  await whole();
  await page.close();
}

/** With the keyboard alone, from the first Tab. */
async function byKeys(viewport) {
  const { page, now, tabTo, seen, history, stop, isOn, asks, answers, lists, airport, looking } = await visit({ viewport });
  const key = async (name) => { await page.keyboard.press(name); await page.waitForTimeout(80); };
  const on = (chart, name) => page.locator(`${chart} [data-node="${name}"] .vzf-net-ring`).count();
  /** The arrow keys go through a chart from its top to its end. */
  const goTo = async (chart, name) => {
    await key('Home');
    for (let i = 0; i < 12 && !(await on(chart, name)); i++) await key('ArrowDown');
    assert.equal(await on(chart, name), 1, `the arrow keys reach ${name}`);
  };
  const onPanel = () => page.evaluate(() => document.activeElement.id === 'panel');
  await tabTo(() => !!document.activeElement.closest('#map .vzf-net-picture'));
  await goTo('#map', 'SEA');
  await seen('#map .vzf-net-ring');
  // a person who cannot see it hears what is drawn: a dot, and a line with its caption
  const told = async () => (await page.locator('[aria-live]').allTextContents()).join(' ');
  assert.match(await told(), /Seattle, 140 late flights/);
  await key('ArrowRight');
  const [, there, late] = /Edge between Seattle and (.+)\. Caption: (\d+) late flights? between them/.exec(await told()) ?? assert.fail(await told());
  assert.equal(Number(late), between('Seattle', there), `the late flights between Seattle and ${there}`);
  await goTo('#map', 'SEA');
  await key('Enter');
  await now(SEA);
  assert.equal(await airport(), 'SEA');
  await key('Delete');
  await now(start);

  // the airport by its name, then the time of day, then a flight
  // the list goes from name to name while a person types, and only the one it comes to rest on is a step
  await tabTo(() => document.activeElement.id === 'from');
  await page.keyboard.type('San D');
  await now(SAN);
  await tabTo(() => document.activeElement.getAttribute('aria-label')?.startsWith('select 12–16 '));
  await key('Enter');
  await lists(noon);
  await tabTo(() => document.activeElement.dataset.flight === 'SAN 13:30 N8910Q');
  await key('Enter');
  await answers(because);
  assert(await onPanel(), 'the button that was pressed is gone, so its answer has the keyboard');
  // the day of the plane has arrow keys of its own
  await tabTo(() => !!document.activeElement.closest('.day .vzf-net-picture'));
  await goTo('.day', day[0]);
  assert.match(await told(), /the 05:40 from Nashville to Washington \(DCA\), 56 minutes late, most of it began here, new: airline 48 minutes and air traffic 8 minutes/);
  await key('Enter');
  await asks('Why was the 05:40 from Nashville to Washington (DCA) late?');
  assert.deepEqual([await looking('chosen'), await looking('faded')], [[1], [2, 3, 4]]);
  assert(await page.evaluate(() => !!document.activeElement.closest('.day')), 'the keyboard is still on the chart');
  await tabTo(() => document.activeElement.id === 'again');
  await key('Enter');
  await lists(noon);
  assert(await onPanel(), 'the way back has the keyboard on the heading of the list');
  assert.deepEqual(await history(), ['Flights from Seattle', 'Let go of the airport', 'Flights from San Diego', 'Flights between 12:00 and 16:00', why, 'Why was the 05:40 from Nashville to Washington (DCA) late?', 'Back to the list'].map((step) => `${step} by you`));

  // Stop does not vanish from under the keyboard: not when the agent is done, and not when it is pressed
  for (const pressed of [false, true]) {
    await page.reload();
    await now(start);
    await page.getByRole('button', { name: why, exact: true }).focus();
    await page.keyboard.press('Enter');
    await stop.focus();
    if (pressed) await page.keyboard.press('Enter');
    await page.waitForFunction((text) => document.querySelector('#now').textContent !== text, working);
    if (!pressed) await now(found[why]);
    assert(await isOn('Stop'), 'the keyboard is still on Stop');
    assert.equal(await stop.getAttribute('aria-disabled'), 'true', 'there is nothing to stop any more');
    await page.keyboard.press('Tab');
    await stop.waitFor({ state: 'detached' });
  }
  await page.close();
}

/** The agent, with its arrow in motion as a visitor sees it. */
async function byAgent(viewport) {
  const { page, now, at, press, twice, node, history, stop, told, asks, answers, lists, flight } = await visit({ viewport, reducedMotion: 'no-preference' });
  await press(why);
  await now(working);
  await now(found[why]);
  await asks(why);
  await at('Step 3 of 3');
  assert.equal(await stop.count(), 0);
  assert.deepEqual(await history(), ['Flights from San Diego', 'Flights between 12:00 and 16:00', why].map((step) => `${step} by the agent`));
  // on a phone the answer stands under the map, and it comes into view by itself
  assert(await page.locator('#panel').evaluate((one) => { const { top, bottom } = one.getBoundingClientRect(); return top >= 0 && bottom <= innerHeight; }), 'the answer is in view');
  // the numbers come one after another, and then the map is still
  await page.waitForFunction(() => document.getAnimations().length === 0);
  await press(several);
  await now(found[several]);
  await press(unknown);
  await now(found[unknown]);
  await page.getByText('The record stops here: the flight before ended at another airport').waitFor();
  // the same question again finds its answer on the page, and presses nothing
  await at('Step 8 of 8');
  await press(unknown);
  await now(found[unknown]);
  await at('Step 8 of 8');

  // with another flight of the same airport on the page, it goes back to the list first
  await page.reload();
  await now(start);
  await node('SAN').click();
  await flight('SAN 13:05 N586DT').click();
  await answers('This delay began here. The record names the air traffic system (66 min).');
  await press(why);
  await now(found[why]);
  assert.deepEqual((await history()).slice(2), ['Back to the list', 'Flights between 12:00 and 16:00', why].map((step) => `${step} by the agent`));

  // the same question again begins again, and the page says so until the answer is there
  await page.reload();
  await now(start);
  const lines = await told();
  await twice(why);
  await now(found[why]);
  assert.deepEqual([(await lines())[0], (await lines()).at(-2), (await lines()).at(-1)], [start, working, found[why]]);
  assert.equal(await stop.count(), 0);

  // Stop keeps what the agent has done, and a person comes first
  await page.reload();
  await now(start);
  await press(why);
  await at('Step 1 of 1');
  await stop.click();
  await now(SAN);
  await page.waitForTimeout(1500);
  await at('Step 1 of 1');
  await press(why);
  await at('Step 2 of 2');
  await node('SEA').click();
  await page.waitForTimeout(1500);
  await at('Step 3 of 3');
  await lists('37 late flights from Seattle between 12:00 and 16:00');
  await page.close();
}

/** Dark, a forced theme, large text and small windows: nothing runs out of its place, covers another or vanishes. */
async function dressed([width, colorScheme, forcedColors, font]) {
  const where = `${width} ${colorScheme} ${forcedColors} ${font}`;
  const { page, now, press, fits, whole, node } = await visit({ viewport: { width, height: 900 }, colorScheme, forcedColors, font });
  const boxes = (marks) => page.locator(marks).evaluateAll((all) => all.map((one) => { const { left, right, top, bottom } = one.getBoundingClientRect(); return { text: one.textContent, left, right, top, bottom }; }));
  const apart = (all, what) => all.forEach((a, i) => { for (const b of all.slice(i + 1)) assert(Math.min(a.right, b.right) - Math.max(a.left, b.left) < 1.5 || Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) < 1.5, `${where}: ${what} "${a.text}" and "${b.text}" cover each other`); });
  const within = (inner, outer, what) => { for (const one of inner) assert(one.left >= outer.left - 0.5 && one.right <= outer.right + 0.5 && one.top >= outer.top - 0.5 && one.bottom <= outer.bottom + 0.5, `${where}: ${what} "${one.text}" stands whole in its place`); };
  await now(start);
  await fits();
  await whole();
  const [card] = await boxes('.where');
  const names = await boxes('#map .over > g > text');
  assert(names.length >= 4, `${where}: the largest airports have their names`);
  apart(names, 'names');
  within(names, card, 'the name');
  const look = (marks) => page.locator(marks).first().evaluate((one) => { const { fill, stroke, strokeWidth, fontSize } = getComputedStyle(one); return { colours: `${fill} ${stroke}`, wide: parseFloat(strokeWidth), letters: parseFloat(fontSize) }; });
  /** The letters of both charts are as large as a person asked for. A small map takes a little of that. */
  const letters = async (marks, least) => { const { letters } = await look(marks); assert(letters >= (least * font) / 16 && letters <= (13 * font) / 16, `${where}: ${marks} has letters of ${letters}`); };
  await letters('#map .over > g > text', 10);
  const row = page.locator('ol.late button').first();
  assert(await row.evaluate((one) => one.scrollWidth <= one.clientWidth + 1), `${where}: a flight of the list stands whole in its row`);
  // the times of day under the bars have room between them, and the key has the looks of the bars
  const times = await boxes('#hours .vzf-tick');
  assert.equal(times.length, 6);
  times.slice(1).forEach((one, i) => assert(one.left - times[i].right >= 2, `${where}: ${times[i].text} runs into ${one.text}`));
  const [key, bars] = await page.evaluate(() => {
    const look = (one, name) => getComputedStyle(one)[name], tallest = [...document.querySelectorAll('#hours .vzf-share')].at(-2), [full, pale] = ['full', 'pale'].map((each) => document.querySelector(`.key.${each}`));
    return [[look(full, 'backgroundColor'), look(pale, 'borderTopColor')], [look(tallest.querySelector('.vzf-share-part'), 'fill'), look(tallest.querySelector('.vzf-share-context'), 'stroke')]];
  });
  assert.deepEqual(key, bars, `${where}: the key of the times of day`);
  // a forced theme takes colours away. Each mark of a key, and each bar beside a count, still has what it is filled with
  if (forcedColors === 'active') {
    const marks = await page.locator('i.key, .bar-of').all(), look = async () => { const all = []; for (const one of marks) all.push(await one.screenshot()); return all; };
    const shown = await look(), hide = await page.addStyleTag({ content: 'i.key, .bar-of { background: none !important; }' }), without = await look();
    await hide.evaluate((one) => one.remove());
    assert.equal(marks.length, 11);
    shown.forEach((one, i) => assert(!one.equals(without[i]), `${where}: mark ${i + 1} is empty`));
  }
  await node('SAN').click();
  await now(SAN);
  apart(await boxes('#map .over > g > text'), 'names');

  // the longest day there is, and the one with the longest words
  for (const question of [several, unknown]) {
    await press(question);
    await now(found[question]);
    await fits();
    await whole();
    const [numbers, [map]] = [await boxes('#map .nth circle'), await boxes('.where')];
    assert.equal(numbers.length, question === several ? 7 : 5);
    within(numbers, map, 'a number');
    apart([...await boxes('#map .nth text'), ...await boxes('#map .over > g > text')], 'the names and numbers');
    const rows = page.locator('.day .flight');
    for (let i = 0; i < await rows.count(); i++) {
      const drawn = await rows.nth(i).evaluate((one) => {
        const at = (each) => { const { left, right, top, bottom } = each.getBoundingClientRect(); return { text: each.textContent, left, right, top, bottom }; };
        return { tile: at(one.querySelector('.tile')), texts: [...one.querySelectorAll(':scope > text')].map(at), bars: [...one.querySelectorAll('rect:not(.tile)')].map(at) };
      });
      within([...drawn.texts, ...drawn.bars], drawn.tile, `row ${i + 1}:`);
      apart(drawn.texts, `the words of row ${i + 1}:`);
    }
    const [tiles, flown] = [await boxes('.day .flight .tile'), await boxes('.day .flown text')];
    for (const words of flown) assert(tiles.every((tile) => words.bottom <= tile.top + 1.5 || words.top >= tile.bottom - 1.5), `${where}: "${words.text}" stands between two flights`);
  }
  // the flight in question, its answer and the rest are told apart, and not by colour alone
  await node('PIA 16:22 N587NN').click();
  await page.locator('.day .flight.faded').waitFor();
  const [chosen, reached, faded] = [await look('.day .chosen .tile'), await look('.day .reached .tile'), await look('.day .faded .tile')];
  assert(chosen.wide >= 2 * reached.wide && reached.colours !== faded.colours, `${where}: ${JSON.stringify([chosen, reached, faded])}`);
  // and so are their ways and numbers on the map
  const [way, otherWay, nth, otherNth] = [await look('.leg:not(.other)'), await look('.leg.other'), await look('.nth:not(.other) circle'), await look('.nth.other circle')];
  assert(way.wide >= 2 * otherWay.wide && way.colours !== otherWay.colours && nth.colours !== otherNth.colours, `${where}: ${JSON.stringify([way, otherWay, nth, otherNth])}`);
  await letters('.day .when', 13);
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  await page.close();
}

const [desk, phone] = [{ width: 1360, height: 900 }, { width: 390, height: 844 }];
const looks = [[1240, 'dark', 'none', 16], [360, 'light', 'active', 16], [320, 'light', 'none', 16], [768, 'light', 'none', 16], [1240, 'light', 'none', 32], [360, 'dark', 'none', 32]];
await walkAll(Object.fromEntries([
  ...[byPointer, byKeys, byAgent].flatMap((walk) => [[`desk, ${walk.name}`, () => walk(desk)], [`phone, ${walk.name}`, () => walk(phone)]]),
  ...looks.map((look) => [look.join(' '), () => dressed(look)]),
]));
console.log('flights by pointer, by keys and by its agent, on a desk and a phone, dark, forced colours, 200% text and small windows passed');
