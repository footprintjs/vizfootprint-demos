/** The page `web/site/flights`: the tables, the walk back and where it ends, the words, the map and the rows at every size, a press, and the scripted agent. */
import { vizAsTools } from 'vizfootprint';
import { describe, expect, it } from 'vitest';
import record from '../data/flights/2026-07-06.json';
import { chainOf, endOf, ends, handedOn, newMinutes, wayTo, type End } from '../web/site/flights/chain';
import { countryAt, indexOf, legsOf, linesOf, MARGIN, radius, sizesOf } from '../web/site/flights/country';
import { airports, flightOf, flights, gaps, handovers, lateOnes, nameOf, parts, reasons, spots, tally, type Flight } from '../web/site/flights/flights';
import { example, questionsOn, small, unknown } from '../web/site/flights/guide';
import { boxOf, crosses, labelsFor, type Dot } from '../web/site/flights/labels';
import { inLines, LEFT, lettersOf, passedOn, RIGHT, rowsOf, SMALL, WIDE, type Line } from '../web/site/flights/rows';
import { askedNow, chain, HOURS, MAP, openFlights, type Flights } from '../web/site/flights/session';
import { afterWords, hourWords, lateWords, nowWords, questionWords, shownWords, stepWords, whyWords } from '../web/site/flights/words';
import { travelOf } from '../web/site/network-page/steps';

/** The rows of the file, by name, read here without the code of the page. */
const rows = record.flights.map(([plane, from, to, day, planned, late, why, earlier], i) => {
  const [airline, weather, system, security, handed] = (why ?? []) as readonly number[];
  return { i, plane, from: from as string, to: to as string, today: day === 0, planned: planned as string, late: late as number, own: airline! + weather! + system! + security!, handed, earlier: earlier as number | string | null };
});
const keyOf = ({ i }: { readonly i: number }) => { const { from, today, planned, plane } = rows[i]!; return `${from} ${today ? '' : 'Sunday '}${planned.replace(/..$/, ':$&')} ${plane}`; };
/** The walk back from a row, done a second time with a plain loop: the rows it goes through, and why it ends. */
function back(i: number): { readonly way: readonly number[]; readonly end: End } {
  const way = [i];
  for (let one = rows[i]!; ; one = rows[one.earlier as number]!, way.unshift(one.i)) {
    if (one.late < 15) return { way, end: 'little' };
    const before = typeof one.earlier === 'number' ? rows[one.earlier]! : undefined, lacks = before && one.handed! - before.late;
    if (before && before.late > 0 && lacks! < 15) continue;
    if (one.own > one.handed!) return { way, end: 'cause' };
    return { way, end: before ? (before.late > 0 ? 'too little' : 'on time') : (one.earlier as End) };
  }
}
/** The day of every plane that has a late flight, once. */
const days = [...new Map(lateOnes.map(({ flight }) => { const day = chainOf(flight); return [day[0]!.flight, day]; })).values()];
const asked = rows.filter(({ today, late, handed }) => today && late >= 15 && handed! > 0);

describe('the tables', () => {
  it('hold every late flight of the day, and the minutes of each add up', () => {
    expect([record.planned, record.cancelled, record.turnedAway, record.airlines, airports.length]).toEqual([21225, 985, 125, 12, 348]);
    expect([lateOnes.length, handedOn.length, asked.length]).toEqual([6859, 4107, 4107]);
    for (const one of lateOnes) expect(one.handed! + reasons.reduce((sum, reason) => sum + one[reason]!, 0), one.flight).toBe(one.late);
    // below 15 minutes no reason is kept, and nothing is made up for it
    for (const one of flights.filter(({ late }) => late < 15)) expect([one.handed, newMinutes(one)], one.flight).toEqual([null, []]);
  });
  it('name each flight once, and between two airports of the map', () => {
    expect(new Set(flights.map(({ flight }) => flight)).size).toBe(flights.length);
    expect(new Set(airports.map(({ name }) => name)).size).toBe(airports.length);
    for (const { flight, from, to, part, planned } of flights) {
      expect(indexOf.has(from) && indexOf.has(to) && from !== to, flight).toBe(true);
      expect(planned >= part.slice(0, 2) && planned < part.slice(3), `${flight} is of ${part}`).toBe(true);
    }
    expect(parts.map((part) => tally(lateOnes, (one) => one.part).get(part))).toEqual([9, 48, 534, 904, 1248, 1698, 1713, 705]);
  });
  it('believe a flight before only where it can hand on what the next one lost', () => {
    const lacks = ({ before, after }: { readonly before: Flight; readonly after: Flight }) => after.handed! - before.late;
    const believed = handovers.map(({ before, after }) => ({ before: flightOf(before), after: flightOf(after) }));
    for (const { before, after } of believed) {
      expect([after.plane, after.from], after.flight).toEqual([before.plane, before.to]);
      expect(before.late, after.flight).toBeGreaterThan(0);
    }
    // the two sides of the border, both of them in the record
    expect(Math.max(...believed.map(lacks))).toBe(14);
    expect(Math.min(...[...gaps].filter(([, { gap }]) => gap === 'too little').map(([after, { before }]) => lacks({ before: before!, after: flightOf(after) })))).toBe(15);
    // so many of the late flights had one before them that ended where they began, and so many of those are believed
    const pairs = handedOn.filter(({ flight }) => gaps.get(flight)?.before || !gaps.has(flight));
    expect([pairs.length, pairs.filter(({ flight }) => !gaps.has(flight)).length]).toEqual([3844, 3230]);
    // a plane flies on once, so the flights of one plane never part and never meet
    expect(new Set(handovers.map(({ before }) => before)).size).toBe(handovers.length);
    // and there is one or the other for each flight that lost time to its plane
    const late = new Set(handovers.map(({ after }) => after));
    for (const { flight, handed } of flights) expect(Number(gaps.has(flight)) + Number(late.has(flight)), flight).toBe(handed ? 1 : 0);
  });
});

describe('the walk back', () => {
  it('goes through the same flights as a plain loop over the file, and ends for the same reason', () => {
    for (const { i } of asked) {
      const { way, end } = back(i), mine = wayTo(flightOf(keyOf({ i })));
      expect(mine.map(({ flight }) => flight)).toEqual(way.map((one) => keyOf({ i: one })));
      expect(endOf(mine[0]!), mine[0]!.flight).toBe(end);
    }
  });
  it('ends as often in each way as a count in another language found, from the file of the bureau itself', () => {
    expect(ends).toEqual({ cause: 2243, little: 745, 'on time': 412, 'too little': 364, none: 42, elsewhere: 170, 'turned away': 131 });
    expect(Object.fromEntries(tally(handedOn, (one) => String(wayTo(one).length)))).toEqual({ 1: 877, 2: 1855, 3: 881, 4: 341, 5: 117, 6: 30, 7: 6 });
  });
  it('is the first part of the day of the plane, however it is entered', () => {
    const day = ['LAX 09:20 N3765', 'SFO 11:45 N3765', 'LAX 14:30 N3765', 'SFO 16:48 N3765', 'LAX 19:27 N3765'];
    for (const [i, flight] of day.entries()) {
      expect(chainOf(flight).map((one) => one.flight)).toEqual(day);
      expect(wayTo(flightOf(flight)).map((one) => one.flight)).toEqual(day.slice(0, i + 1));
    }
  });
});

describe('the words', () => {
  const flight = (key: string) => whyWords(flightOf(key));
  it('say where a delay began, and why', () => {
    expect(whyWords(example)).toBe('All 31 minutes came with the plane. It began 4 flights earlier: the 09:20 from Los Angeles to San Francisco was 45 minutes late. The record names the air traffic system (45 min). 18 minutes more came up on the way.');
    expect(flight('SFO 00:16 N446AN')).toBe('All 19 minutes came with the plane. It began one flight earlier: the Sunday 20:18 from Charlotte to San Francisco was 62 minutes late. The record names extreme weather (56 min) and the air traffic system (6 min).');
    expect(flight('CLE 00:40 N660FR')).toBe('This delay began here. The record names extreme weather (5 h 39 min) and the air traffic system (1 min).');
  });
  it('claim no more than most of it where some minutes came with the plane as well', () => {
    expect(flight('SJU 01:00 N17420')).toBe('Most of this delay began here. The record names the airline (8 h 58 min) and the air traffic system (6 min). 5 h 18 min more came with the plane.');
    for (const one of lateOnes) {
      const first = wayTo(one)[0]!, says = whyWords(one);
      if (endOf(first) === 'cause') expect(/(^|\. )Most of (this delay|it) began /.test(says), says).toBe(first.handed! > 0);
      else expect(says).not.toMatch(/\bbegan (here|one|\d)/);
    }
  });
  it('say why the record does not know, each time in its own way', () => {
    const no = 'So the record does not say where this delay began.';
    expect(whyWords(small)).toBe('86 of 90 minutes came with the plane. The walk back ends 6 flights earlier, at the 06:00 from Memphis to Orlando. It was only 1 minute late, and under 15 minutes no reason is kept. 90 minutes more came up on the way, the most at the 19:10 from Dallas to Las Vegas: the airline (22 min) and the air traffic system (9 min).');
    expect(whyWords(unknown)).toBe(`101 of 117 minutes came with the plane. The walk back ends 4 flights earlier, at the 08:35 from Dallas/Fort Worth to Houston (IAH). There the flight before was only 46 minutes late, too little for 101 minutes. ${no} 57 minutes more came up on the way.`);
    expect(flight('MIA 09:55 N404AN')).toBe(`All 39 minutes came with the plane. The walk back ends one flight earlier, at the Sunday 22:00 from Los Angeles to Miami. There the flight before came in 11 minutes early. ${no}`);
    expect(flight('LFT 10:52 N587NN')).toBe(`All 5 h 40 min came with the plane. The walk back ends one flight earlier, at the 08:50 from Dallas/Fort Worth to Lafayette, LA. There the record holds no earlier flight of this plane. ${no}`);
    expect(flight('DTW 06:10 N543EA')).toBe(`All 8 h 36 min came with the plane. But the flight before ended in another city. ${no}`);
    expect(flight('JFK 06:59 N330TJ')).toBe(`4 h 50 min of 5 h 26 min came with the plane. But the flight before was sent to another airport. ${no}`);
  });
  it('hold for every flight of the page, both ways', () => {
    for (const one of flights) for (const says of [whyWords(one), afterWords(one), questionWords(one.flight, 'upstream'), questionWords(one.flight, 'downstream')]) expect(says, one.flight).not.toMatch(/undefined|null|NaN|: \.| {2}|\b0 min|\b1 (minutes|flights)\b/);
    expect(afterWords(flightOf('LAX 09:20 N3765'))).toBe('4 more flights were late because the plane was. The last one, the 19:27 from Los Angeles to Seattle, was 31 minutes late.');
    expect(afterWords(example)).toBe('The record names no later flight that was late because of this one.');
  });
  it('count a time and the parts of a day as a person does', () => {
    expect([1, 45, 179, 180, 190].map((late) => lateWords(late, 'minute'))).toEqual(['1 minute late', '45 minutes late', '179 minutes late', '3 h late', '3 h 10 min late']);
    expect([lateWords(-3), lateWords(0)]).toEqual(['3 min early', 'on time']);
    expect([['18–21'], ['21–24', '18–21'], ['06–09', '18–21']].map(hourWords)).toEqual(['between 18:00 and 21:00', 'between 18:00 and 24:00', 'in 2 parts of the day']);
    expect(shownWords({ airport: 'LAX', hours: ['18–21'] })).toBe(' from Los Angeles between 18:00 and 21:00');
  });
});

describe('the map', () => {
  const sizes = [[1320, 1], [860, 1], [600, 1], [390, 1], [334, 1], [334, 2], [240, 1]] as const;
  it('covers no airport with another, and leaves room to see every line', () => {
    for (const [room, em] of sizes) {
      const { radii, at, width, height } = countryAt(sizesOf(room, em).scale), where = `${room} at ${em}`, between = (i: number, j: number) => Math.hypot(at[i]!.x - at[j]!.x, at[i]!.y - at[j]!.y) - radii[i]! - radii[j]!;
      // at the very least size the dots at the coasts may take one pixel more
      expect(width, where).toBeLessThanOrEqual(room + Number(room < 286));
      at.forEach(({ x, y }, i) => {
        const r = radii[i]!, name = `${where}: ${airports[i]!.name}`;
        expect(x >= r - 0.01 && y >= r - 0.01 && x + r <= width - 2 * MARGIN + 0.01 && y + r <= height - 2 * MARGIN + 0.01, `${name} is on the map`).toBe(true);
        for (let j = i + 1; j < at.length; j++) if (between(i, j) < 2) expect.fail(`${name} and ${airports[j]!.name} stand too close`);
      });
      // the chart of the library does not draw a line with less than 2 pixels to see
      for (const { source, target } of linesOf(lateOnes)) expect(between(indexOf.get(source)!, indexOf.get(target)!), `${where}: ${source} ${target}`).toBeGreaterThanOrEqual(2);
    }
  });
  it('moves a dot no farther than its README says', () => {
    // on a desk and on a phone
    const farthest = (room: number) => {
      const { scale } = sizesOf(room, 1), { at, moved, width } = countryAt(scale);
      return [Math.round(width), Math.round(Math.max(...at.map(({ x, y }, i) => Math.hypot(x - moved.x - spots[i]!.x * scale, y - moved.y - spots[i]!.y * scale))))];
    };
    expect([738, 342].map(farthest)).toEqual([[704, 18], [331, 16]]);
  });
  it('keeps every number of every plane on the map, and none on another', () => {
    for (const [room, em] of sizes) {
      const { scale, disc } = sizesOf(room, em), country = countryAt(scale), { width, height } = country;
      for (const day of days) {
        const middles = legsOf(day, country, disc, em).map(({ middle }) => middle), where = `${room} at ${em}: ${day[0]!.flight}`;
        for (const [i, { x, y }] of middles.entries()) {
          if (Math.min(x, y, width - 2 * MARGIN - x, height - 2 * MARGIN - y) < disc - MARGIN - 0.01) expect.fail(`${where}: ${i + 1} leaves the map`);
          for (const other of middles.slice(i + 1)) if (Math.hypot(other.x - x, other.y - y) < 1.9 * disc) expect.fail(`${where}: a number covers ${i + 1}`);
        }
      }
    }
  });
  it('writes no name over another, over a number or beside the map', () => {
    const many = tally(lateOnes, ({ from }) => from), order = [...airports].sort((a, b) => (many.get(b.airport) ?? 0) - (many.get(a.airport) ?? 0));
    for (const [room, em] of sizes) {
      const { scale, text } = sizesOf(room, em), { at, width } = countryAt(scale), dots = order.map(({ airport, name }): Dot => ({ name, ...at[indexOf.get(airport)!]!, r: radius(many.get(airport) ?? 0, scale) }));
      const taken = [{ left: 0, right: 40, top: 0, bottom: 40 }];
      for (const first of [0, 1, 40, 200]) {
        const labels = labelsFor(dots.slice(first, first + 3), dots, { text, width: width - 2 * MARGIN, taken, most: 20 }), boxes = [...taken, ...labels.map((label) => boxOf(label, text))];
        boxes.forEach((box, i) => { expect(box.left >= 0 && box.right <= width, `${room} at ${em}`).toBe(true); for (const other of boxes.slice(i + 1)) expect(crosses(box, other), `${room} at ${em}`).toBe(false); });
      }
    }
  });
});

describe('the rows of a day', () => {
  const said = (lines: readonly Line[]) => lines.map((line) => line.map(({ word }) => word).join(' ')).join(' ');
  it('say of every flight where it went and what it brought in, at any width', () => {
    for (const width of [38, 26, 18, 11]) for (const day of days) for (const { one, way, ways, notes } of rowsOf(day, width)) {
      expect(way ?? said(ways.map(({ line }) => line)), one.flight).toBe(`${nameOf(one.from)} → ${nameOf(one.to)}`);
      const note = said(notes.map(({ line }) => line)), fresh = newMinutes(one);
      if (one.handed === null) expect(note, one.flight).toBe('no reason is kept under 15 min');
      else if (!fresh.length) expect(note, one.flight).toBe('nothing new, all of it came with the plane');
      else expect(notes.flatMap(({ line }) => line.flatMap(({ reason }) => reason ?? [])), one.flight).toEqual(fresh.map(({ reason }) => reason));
    }
    expect(rowsOf(chainOf(small.flight), 38).map(({ notes }) => said(notes.map(({ line }) => line))).slice(0, 2)).toEqual(['no reason is kept under 15 min', 'new: airline 16 min']);
    expect(said(passedOn(example, 38))).toBe('31 min went on with the plane');
  });
  it('take more lines before a word leaves its row, and grow with them', () => {
    for (const width of [38, 26, 18, 11]) for (const day of days) {
      const long = width - LEFT - RIGHT;
      for (const { one, when, late, way, together, lateAt, ways, bar, notes, height } of rowsOf(day, width)) {
        const where = `${one.flight} at ${width}`;
        if (way !== undefined) expect((when.length + late.length + 2) * 0.6 + way.length * WIDE, where).toBeLessThanOrEqual(long);
        for (const { line } of ways) if (line.length > 1) expect(lettersOf(line) * WIDE, where).toBeLessThanOrEqual(long);
        for (const { line } of notes) if (line.length > 1) expect(lettersOf(line) * WIDE * SMALL, where).toBeLessThanOrEqual(long);
        // from the top to the end, and nothing on another line
        const stands = [1.35, ...(together ? [] : [lateAt]), ...ways.map(({ at }) => at), bar + 0.375, ...notes.map(({ at }) => at), height];
        stands.slice(1).forEach((at, i) => { if (at - stands[i]! < 0.9) expect.fail(`${where}: ${stands}`); });
      }
    }
    // the size of a card on a desk and on a phone: one line for the cities, and then two
    expect([38, 26].map((width) => rowsOf(chainOf(unknown.flight), width).map(({ height }) => Math.round(height * 100) / 100))).toEqual([Array(5).fill(4.7), Array(5).fill(6.05)]);
  });
  it('leave a word whole that is longer than a line', () => {
    expect(inLines([{ word: 'Scranton/Wilkes-Barre' }, { word: '→' }, { word: 'O’Hare', reason: 'airline' }], 10).map((line) => line.length)).toEqual([1, 2]);
  });
});

async function now({ view }: Flights) {
  await view.refresh();
  const state = view.getState(), asks = askedNow(state);
  return { state, asks, says: nowWords(asks) };
}
const history = ({ state }: Awaited<ReturnType<typeof now>>) => travelOf(state).explore.bars.map(({ id, writer }) => `${stepWords(state.commits.find((one) => one.id === id)!)} ${writer}`);
/** The same as a press on a bar, and one with Shift on another. */
async function hour({ view }: Flights, ...values: readonly string[]) {
  const answer = await view.emit(HOURS, values.length === 1 ? { rawValue: values[0], encoding: { kind: 'point', field: 'part' } } : { rawValue: { values }, encoding: { kind: 'match', field: 'part' } });
  expect(answer).toMatchObject({ ok: true });
}

describe('a press', () => {
  it('goes from an airport to a flight and back, each one step', async () => {
    const page = openFlights();
    expect((await now(page)).says).toBe('Each dot is an airport. The larger it is, the more flights left there and came in late. Press one.');
    await page.pick('LAX');
    expect((await now(page)).asks).toEqual({ walk: undefined, airport: 'LAX', hours: [] });
    expect((await now(page)).says).toMatch(/^\d+ of \d+ flights from Los Angeles came in 15 minutes late or more\. The lines go to where they flew\. Now choose a flight\.$/);
    await page.ask(example.flight);
    const why = await now(page);
    expect(why.asks.walk).toMatchObject({ seed: example.flight, derivation: 'upstream' });
    // the library follows the plane through the table, and finds what the page's own walk finds
    expect([...why.asks.walk!.ids].sort()).toEqual(wayTo(example).map(({ flight }) => flight).filter((one) => why.asks.walk!.ids.includes(one)).sort());
    expect(why.says).toBe('The numbers follow the plane from flight to flight.');
    await page.ask('LAX 14:30 N3765', 'downstream');
    expect((await now(page)).says).toBe('The numbers follow the plane from flight to flight. What is grey is not part of the answer.');
    await page.letGo();
    const last = await now(page);
    // the airport is still picked, so the list is the one the person came from
    expect(last.asks).toEqual({ walk: undefined, airport: 'LAX', hours: [] });
    expect(history(last)).toEqual(['Flights from Los Angeles person', 'Why was the 19:27 from Los Angeles to Seattle late? person', 'What came after the 14:30 from Los Angeles to San Francisco? person', 'Back to the list person']);
    // a step back asks again
    await page.view.seek(last.state.commits[1]!.id);
    expect((await now(page)).asks.walk?.seed).toBe(example.flight);
    page.agent.dispose();
  });
  it('follows every plane as far as the walk of this page does', async () => {
    const page = openFlights();
    for (const one of [example, small, unknown, flightOf('SJU 01:00 N17420'), flightOf('DTW 06:10 N543EA')]) for (const way of ['upstream', 'downstream'] as const) {
      await page.ask(one.flight, way);
      const { walk } = (await now(page)).asks, all = chainOf(one.flight).map(({ flight }) => flight), at = all.indexOf(one.flight);
      expect(all.filter((flight) => flight === one.flight || walk!.ids.includes(flight)), `${one.flight} ${way}`).toEqual(way === 'upstream' ? all.slice(0, at + 1) : all.slice(at));
    }
    page.agent.dispose();
  });
  it('on an airport while a flight is on the page goes to the flights of that airport', async () => {
    const page = openFlights();
    await page.ask(example.flight);
    await page.pick('SEA');
    expect((await now(page)).asks).toEqual({ walk: undefined, airport: 'SEA', hours: [] });
    page.agent.dispose();
  });
});

describe('the scripted agent', () => {
  /** Runs a script with the tool alone, without an arrow. Each press is on something that is on the page then. */
  async function run(page: Flights, question: number): Promise<number> {
    const tools = vizAsTools(page.session, { as: 'agent' });
    let presses = 0;
    await questionsOn(page)[question]!.script(async (one) => {
      const { walk, airport, hours } = (await now(page)).asks, seed = 'seed' in one ? one.seed : undefined;
      if (seed === null) expect(walk, 'the way back to the list').toBeDefined();
      else if (one.viewId !== MAP) expect(walk, 'the list and the times of day').toBeUndefined();
      if (typeof seed === 'string') {
        const { from, part } = flightOf(seed);
        expect([airport, hours], `${seed} is in the list`).toEqual([from, [part]]);
      }
      const { ok } = (await tools.call('viz.dispatch', { verb: 'select', ...one })) as unknown as { readonly ok: boolean };
      expect(ok).toBe(true);
      presses++;
      await page.view.refresh();
    });
    return presses;
  }
  it('comes to the flight in question from wherever a person left the page', async () => {
    const starts: readonly ((page: Flights) => Promise<unknown>)[] = [
      async () => undefined,
      (page) => page.pick('SEA'),
      async (page) => { await page.pick('LAX'); await hour(page, '18–21'); },
      async (page) => { await page.pick('LAX'); await hour(page, '06–09'); },
      async (page) => { await page.pick('LAS'); await hour(page, '18–21', '21–24'); },
      (page) => page.ask('SFO 16:48 N3765'),
      async (page) => { await page.pick('LAX'); await page.ask(example.flight, 'downstream'); },
      async (page) => { await page.pick('DFW'); await page.ask(unknown.flight); },
    ];
    for (const [i, start] of starts.entries()) for (const [question, one] of [example, small, unknown].entries()) {
      const page = openFlights(), where = `start ${i} > ${question}`;
      await start(page);
      await page.view.refresh();
      const presses = await run(page, question), { asks } = await now(page);
      expect(asks.walk, where).toMatchObject({ seed: one.flight, derivation: 'upstream' });
      expect(presses, where).toBeLessThanOrEqual(3);
      // asked again there is nothing left to press
      expect(await run(page, question), where).toBe(0);
      page.agent.dispose();
    }
  });
  it('answers each question from the tables', () => {
    const page = openFlights();
    expect(questionsOn(page).map(({ ask, answer }) => `${ask} ${answer()}`)).toEqual([
      'Why was the 19:27 from Los Angeles to Seattle late? It began with the 09:20 to San Francisco, 4 flights earlier. The numbers follow the plane.',
      'Is there always one cause? No. This plane was 1 minute late with the 06:00, and 90 minutes late with the 20:45. New minutes came up on all 6 flights after the first.',
      'Does the record always know? No. Here it does not say where the delay began. That is so for 45 of 100 late flights whose plane came in late.',
    ]);
    expect([example, small, unknown].map((one) => endOf(wayTo(one)[0]!))).toEqual(['cause', 'little', 'too little']);
    page.agent.dispose();
  });
  it('leaves its reasons in the history, under its own name', async () => {
    const page = openFlights();
    expect(await run(page, 0)).toBe(3);
    const last = await now(page);
    expect(history(last)).toEqual(['Flights from Los Angeles agent', 'Flights between 18:00 and 21:00 agent', 'Why was the 19:27 from Los Angeles to Seattle late? agent']);
    expect(last.state.commits.map(({ intent }) => intent)).toEqual(['it left from Los Angeles', 'it was planned for 19:27', 'this is the one']);
    expect(last.state.commits.map(({ viewId }) => viewId)).toEqual([MAP, HOURS, chain.edges]);
    expect(nameOf('LAX')).toBe('Los Angeles');
    page.agent.dispose();
  });
});
