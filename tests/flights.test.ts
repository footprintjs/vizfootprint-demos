/** The page `web/site/flights`: the tables, the walk back, where a delay began, the words, the map and the rows at every size, a press, and the scripted agent. */
import { vizAsTools } from 'vizfootprint';
import { describe, expect, it } from 'vitest';
import record from '../data/flights/2026-07-06.json';
import states from '../data/geo/us-states.geo.json';
import { chainOf, newMinutes, stopAt, wayTo } from '../web/site/flights/chain';
import { countryAt, ground, indexOf, legsOf, linesOf, MARGIN, radius, sizesOf } from '../web/site/flights/country';
import { airports, flightOf, flights, gaps, handedOn, handovers, lateOnes, nameOf, parts, reasons, spots, tally, type Flight } from '../web/site/flights/flights';
import { example, questionsOn, several, unknown } from '../web/site/flights/guide';
import { boxOf, crosses, labelsFor, type Dot } from '../web/site/flights/labels';
import { answers, originOf } from '../web/site/flights/origin';
import { inLines, LEFT, lettersOf, passedOn, RIGHT, rowsOf, SMALL, WIDE, type Line } from '../web/site/flights/rows';
import { askedNow, chain, HOURS, MAP, openFlights, type Flights } from '../web/site/flights/session';
import { afterWords, hourWords, lateWords, nowWords, questionWords, shownWords, stepWords, whyWords } from '../web/site/flights/words';
import { travelOf } from '../web/site/network-page/steps';
import { asked, back, keyOf, rows, today, type Row } from './flightRows';

/** The day of every plane that has a late flight, once. */
const days = [...new Map(lateOnes.map(({ flight }) => { const day = chainOf(flight); return [day[0]!.flight, day]; })).values()];

describe('the tables', () => {
  it('hold every late flight of the day, and the minutes of each add up', () => {
    expect([record.planned, record.cancelled, record.turnedAway, record.airlines, airports.length]).toEqual([21225, 985, 125, 12, 348]);
    expect([lateOnes.length, handedOn.length]).toEqual([6859, 4107]);
    expect(lateOnes.map(({ flight }) => flight)).toEqual(today.map(keyOf));
    for (const one of lateOnes) expect(one.handed! + reasons.reduce((sum, reason) => sum + one[reason]!, 0), one.flight).toBe(one.late);
    // all minutes of each reason, as a count of the bureau's own rows gave them: of the late flights, and with those before them
    const each = (of: readonly Flight[]) => [...reasons, 'handed' as const].map((reason) => of.reduce((sum, one) => sum + (one[reason] ?? 0), 0));
    expect([each(lateOnes), each(flights)]).toEqual([[198389, 57786, 114861, 631, 272185], [210552, 65705, 123699, 631, 282067]]);
    // no reason is kept below 15 minutes, and for one that had to land somewhere else first, and nothing is made up for it
    for (const one of flights.filter(({ late, turnedAway }) => late < 15 || turnedAway)) expect([one.handed, newMinutes(one)], one.flight).toEqual([null, []]);
  });
  it('name each flight once, and between two airports of the map', () => {
    expect(new Set(flights.map(({ flight }) => flight)).size).toBe(flights.length);
    // with the name of its day, if that is not this one
    expect(flights.map(({ flight }) => flight)).toEqual(rows.filter(({ late }) => late > 0).map(keyOf));
    expect(Object.fromEntries(tally(flights, ({ weekday }) => weekday))).toEqual({ Thursday: 1, Friday: 4, Saturday: 10, Sunday: 196, '': 7390, Tuesday: 1 });
    expect(new Set(airports.map(({ name }) => name)).size).toBe(airports.length);
    for (const { flight, from, to, part, planned } of flights) {
      expect(indexOf.has(from) && indexOf.has(to) && from !== to, flight).toBe(true);
      expect(planned >= part.slice(0, 2) && planned < part.slice(3), `${flight} is of ${part}`).toBe(true);
    }
    expect(parts.map((part) => [part, tally(lateOnes, (one) => one.part).get(part)])).toEqual([['00–04', 9], ['04–08', 379], ['08–12', 1107], ['12–16', 1740], ['16–20', 2396], ['20–24', 1228]]);
    // the flights of an airport are those that went straight to where they should, so none of its late ones is more than there are
    for (const { airport, flew, late } of airports) expect(late, airport).toBeLessThanOrEqual(flew);
    expect(airports.reduce((sum, { flew }) => sum + flew, 0)).toBe(record.planned - record.cancelled - record.turnedAway);
  });
  it('put each airport into its own state, and on the land', () => {
    type Ring = readonly (readonly number[])[];
    const shapes = states.features.map(({ properties: { name }, geometry: { type, coordinates } }) => ({ name, rings: (type === 'Polygon' ? [coordinates] : coordinates).flat() as unknown as readonly Ring[] }));
    const land = ground.split('M').slice(1).map((ring): Ring => ring.replace('Z', '').split('L').map((at) => at.split(' ').map(Number)));
    /** How far a place is from a shape: nothing when it stands in it. */
    const beside = (rings: readonly Ring[], x: number, y: number) => {
      let within = false, far = Infinity;
      for (const ring of rings) ring.forEach(([x2, y2], i) => {
        const [x1, y1] = ring.at(i - 1) as [number, number], [dx, dy] = [x2! - x1, y2! - y1], on = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
        if (y1 > y !== y2! > y && x < x1 + (dx * (y - y1)) / dy) within = !within;
        far = Math.min(far, Math.hypot(x - x1 - on * dx, y - y1 - on * dy));
      });
      return within ? 0 : far;
    };
    const homes = new Map<string, Set<string>>();
    record.airports.forEach(([, city], i) => {
      const { x, y } = spots[i]!, state = (city as string).slice(-2);
      expect(beside(land, x, y), `${city} at ${x} ${y}`).toBeLessThan(2);
      const [home] = shapes.map(({ name, rings }) => ({ name, far: beside(rings, x, y) })).sort((a, b) => a.far - b.far);
      homes.set(state, (homes.get(state) ?? new Set()).add(home!.name));
    });
    // both airports of Washington stand in Virginia, and the one of Cincinnati in Kentucky. The islands are not among the states
    expect([homes.get('DC'), homes.get('OH')]).toEqual([new Set(['Virginia']), new Set(['Ohio', 'Kentucky'])]);
    homes.get('OH')!.delete('Kentucky');
    for (const other of ['DC', 'PR', 'VI', 'TT']) homes.delete(other);
    for (const [state, names] of homes) expect([...names].join().toUpperCase(), state).toMatch(new RegExp(`^${state[0]}[^,]*${state[1]}[^,]*$`));
    expect(new Set([...homes.values()].flatMap((names) => [...names])).size).toBe(homes.size);
  });
  it('believe a flight before only where it can be the one', () => {
    const believed = handovers.map(({ before, after }) => ({ before: flightOf(before), after: flightOf(after) }));
    for (const { before, after } of believed) {
      expect([after.plane, after.from], after.flight).toEqual([before.plane, before.to]);
      expect(before.late, after.flight).toBeGreaterThan(0);
    }
    // the two sides of each border, all of them in the record
    const lacks = ({ before, after }: { readonly before: number; readonly after: Flight }) => after.handed! - before;
    expect(Math.max(...believed.map(({ before, after }) => lacks({ before: before.late, after })))).toBe(14);
    expect(Math.min(...[...gaps].filter(([, { gap }]) => gap === 'too little').map(([after, { late }]) => lacks({ before: late!, after: flightOf(after) })))).toBe(15);
    const stood = new Map(rows.map((row) => [keyOf(row), row.stood]));
    expect(Math.max(...believed.map(({ after }) => stood.get(after.flight)!))).toBe(105);
    const long = [...gaps].filter(([, { gap }]) => gap === 'long before').map(([after, { late, stood }]) => ({ late: late!, stood: stood!, after: flightOf(after) }));
    expect(Math.min(...long.map(({ stood }) => stood))).toBeGreaterThan(120);
    // and of those that fit by their minutes, the next one is far away
    expect(Math.min(...long.filter(({ late, after }) => late > 0 && lacks({ before: late, after }) < 15).map(({ stood }) => stood))).toBe(162);
    expect([handovers.length, gaps.size]).toEqual([3357, 841]);
    // a plane flies on once, so the flights of one plane never part and never meet
    expect(new Set(handovers.map(({ before }) => before)).size).toBe(handovers.length);
    // and there is one or the other for each flight that lost time to its plane
    const late = new Set(handovers.map(({ after }) => after));
    for (const { flight, handed } of flights) expect(Number(gaps.has(flight)) + Number(late.has(flight)), flight).toBe(handed ? 1 : 0);
  });
});

describe('the walk back', () => {
  it('goes through the same flights as a plain loop over the file, and stops for the same reason', () => {
    for (const row of asked) {
      const { way, stop } = back(row), mine = wayTo(flightOf(keyOf(row)));
      expect(mine.map(({ flight }) => flight)).toEqual(way.map(keyOf));
      expect(stopAt(mine[0]!), mine[0]!.flight).toBe(stop);
    }
    expect(Object.fromEntries(tally(asked, (row) => String(back(row).way.length)))).toEqual({ 1: 813, 2: 1880, 3: 906, 4: 348, 5: 122, 6: 31, 7: 7 });
    expect(Object.fromEntries(tally(asked, (row) => back(row).stop ?? 'began'))).toEqual({ began: 1794, little: 740, 'on time': 632, 'too little': 407, 'long before': 251, elsewhere: 128, 'turned away': 125, part: 25, none: 5 });
  });
  it('is the first part of the day of the plane, however it is entered', () => {
    const day = ['BNA 05:40 N8910Q', 'DCA 09:05 N8910Q', 'DAL 11:50 N8910Q', 'SAN 13:30 N8910Q'];
    for (const [i, flight] of day.entries()) {
      expect(chainOf(flight).map((one) => one.flight)).toEqual(day);
      expect(wayTo(flightOf(flight)).map((one) => one.flight)).toEqual(day.slice(0, i + 1));
    }
  });
});

/** Minutes of which the record does not say where they are from: those of the first flight, which can be from before it, and those of the others. */
const BEFORE = -1, NOWHERE = -2;
/**
 * The way of the minutes, played one by one: each of them knows the number of the flight it began on, or one of these
 * two. Between two flights the plane makes up as many as the table says, and `stays` says which minutes are the last to go.
 */
function play(way: readonly Row[], stays: (from: number) => number): readonly number[] {
  let minutes: readonly number[] = [];
  way.forEach(({ late, own, handed }, n) => {
    const kept = n === 0 ? [] : minutes.map((from) => ({ from, stays: stays(from) })).sort((a, b) => b.stays - a.stays).slice(0, handed!).map(({ from }) => from);
    minutes = [...kept, ...Array<number>(own).fill(n), ...Array<number>(late - own - kept.length).fill(n ? NOWHERE : BEFORE)];
  });
  return minutes;
}
/** Dice that fall the same way each time. */
function dice(seed: number): () => number {
  let state = seed;
  return () => { state = (state * 48271) % 2147483647; return state / 2147483647; };
}

describe('where a delay began', () => {
  const many = (minutes: readonly number[], ...from: readonly number[]) => minutes.filter((one) => from.includes(one)).length;
  it('is what the minutes themselves say, played one by one as badly and as well as they can go', () => {
    const found = { itself: 0, earlier: 0, several: 0, unknown: 0 }, because = { stop: 0, 'made up': 0, rest: 0 };
    for (const row of today) {
      const { way, stop } = back(row), one = flightOf(keyOf(row)), half = one.late / 2, each = [...way.keys()], says = originOf(one);
      /** As many of these minutes as there can still be. */
      const atMost = (...from: readonly number[]) => many(play(way, (one) => (from.includes(one) ? 1 : 0)), ...from);
      const least = each.map((n) => many(play(way, (from) => (from === n ? 0 : 1)), n));
      const began = least.findIndex((minutes) => minutes > half);
      if (began >= 0) {
        expect(says, one.flight).toEqual({ says: 'one', at: flightOf(keyOf(way[began]!)), all: least[began] === one.late });
        found[began === way.length - 1 ? 'itself' : 'earlier']++;
      } else if (each.every((n) => atMost(n, BEFORE, NOWHERE) <= half)) {
        expect(says, one.flight).toEqual({ says: 'several' });
        found.several++;
      } else {
        // the end of the walk is the reason only when half of the minutes or more can be from before it
        const why = atMost(BEFORE) >= half ? 'stop' : each.some((n) => atMost(n) > half) ? 'made up' : 'rest';
        expect(says, one.flight).toEqual({ says: 'unknown', because: why, rest: atMost(BEFORE, NOWHERE) });
        if (why === 'stop') expect(stop, one.flight).toBeDefined();
        found.unknown++;
        because[why]++;
      }
    }
    expect(found).toEqual({ itself: 3930, earlier: 1295, several: 94, unknown: 1540 });
    expect(answers).toEqual(found);
    expect(because).toEqual({ stop: 1083, 'made up': 310, rest: 147 });
  });
  it('stays true however the plane makes up time', () => {
    const throws = dice(20260706);
    for (const row of asked) {
      const { way } = back(row), one = flightOf(keyOf(row)), says = originOf(one);
      for (let turn = 0; turn < 3; turn++) {
        const minutes = play(way, throws), from = [...way.keys()].map((n) => many(minutes, n));
        if (says.says === 'one') expect(from[way.findIndex((one) => keyOf(one) === says.at.flight)], one.flight).toBeGreaterThan(one.late / 2);
        if (says.says === 'several') expect(Math.max(...from), one.flight).toBeLessThanOrEqual(one.late / 2);
      }
    }
  });
  it('is no earlier flight when only a few minutes came with the plane', () => {
    // 1 of 67 minutes came with the plane, and 22 minutes of 23 hours and 29 minutes
    for (const key of ['JFK 17:30 N579DT', 'MGM 18:09 N534AE']) expect(originOf(flightOf(key)), key).toMatchObject({ says: 'one', at: { flight: key }, all: false });
  });
});

describe('the words', () => {
  const flight = (key: string) => whyWords(flightOf(key));
  it('say where most of a delay began, and why', () => {
    expect(whyWords(example)).toBe('81 of 95 minutes came with the plane. Most of it began 3 flights earlier: the 05:40 from Nashville to Washington (DCA) was 56 minutes late. The record names the airline (48 min) and the air traffic system (8 min).');
    expect(flight('OMA 10:00 N298WN')).toBe('All 3 h 1 min came with the plane. It began 2 flights earlier: the 06:25 from Cleveland to St. Louis was 4 h 1 min late. The record names the airline (4 h 1 min).');
    expect(flight('SJU 06:32 N439FR')).toBe('47 of 53 minutes came with the plane. Most of it began 2 flights earlier: the Sunday 19:08 from Washington (IAD) to Dallas/Fort Worth was 118 minutes late. The record names the air traffic system (118 min).');
    expect(flight('CLE 00:40 N660FR')).toBe('This delay began here. The record names extreme weather (5 h 39 min) and the air traffic system (1 min).');
    expect(flight('SJU 01:00 N17420')).toBe('Most of this delay began here. The record names the airline (8 h 58 min) and the air traffic system (6 min). 5 h 18 min more came with the plane.');
    expect(whyWords(several)).toBe('86 of 90 minutes came with the plane. No single flight brought most of it. New minutes came up on 6 flights, the most at the 19:10 from Dallas to Las Vegas: the airline (22 min) and the air traffic system (9 min).');
  });
  it('say why the record does not know, each time in its own way', () => {
    const no = 'So the record does not say where most of this delay began.';
    expect(whyWords(unknown)).toBe(`5 h 26 min of 6 h 11 min came with the plane. The walk back ends 4 flights earlier, at the 08:50 from Dallas/Fort Worth to Lafayette, LA. There the flight before ended at another airport. ${no}`);
    expect(flight('DFW 20:41 N882NN')).toBe(`101 of 117 minutes came with the plane. The walk back ends 4 flights earlier, at the 08:35 from Dallas/Fort Worth to Houston (IAH). There the flight before was only 46 minutes late, too little for 101 minutes. ${no}`);
    expect(flight('PHX 17:08 N604AW')).toBe(`142 of 158 minutes came with the plane. The walk back ends 2 flights earlier, at the 13:49 from Dallas/Fort Worth to San Antonio. There the record shows no flight by this plane in the 5 h 11 min before. ${no}`);
    expect(flight('TPA 21:52 N676FR')).toBe(`All 3 h 31 min came with the plane. The walk back ends 3 flights earlier, at the 13:02 from Cleveland to Raleigh/Durham. There the flight before came in 8 minutes early. ${no}`);
    expect(flight('JFK 06:59 N330TJ')).toBe(`4 h 50 min of 5 h 26 min came with the plane. The walk back ends one flight earlier, at the Sunday 13:04 from Las Vegas to New York (JFK). It had to land somewhere else first, and came in 13 h 22 min late. No reason is kept for such a flight. ${no}`);
    expect(flight('MDW 20:55 N8504G')).toBe(`All 18 minutes came with the plane. The walk back ends one flight earlier, at the 19:15 from Albany to Chicago (MDW). It was only 10 minutes late, and under 15 minutes no reason is kept. ${no}`);
    expect(flight('DTW 06:10 N543EA')).toBe(`All 8 h 36 min came with the plane. But the flight before ended at another airport. ${no}`);
    // the flight before never came, or another plane brought it to its end, or this one took over the flight of another
    expect(flight('LGA 10:00 N27292')).toBe(`4 h 34 min of 4 h 57 min came with the plane. But the flight before, planned for 5 July, had to land somewhere else, and this plane flew only a part of it. ${no}`);
    expect(flight('MIA 12:00 N8009T')).toBe(`All 10 h 48 min came with the plane. But the flight before, planned for 1 July, had to land somewhere else, and this plane flew only a part of it. ${no}`);
    expect(flight('RDU 19:46 N754UW')).toBe(`12 h 48 min of 12 h 54 min came with the plane. But the flight before had to land somewhere else, and this plane flew only a part of it. ${no}`);
    // it left a day late, and before that its plane had flown a flight of that day
    expect(flight('DSM 13:04 N629NN')).toBe(`23 h 34 min of 23 h 58 min came with the plane. But the flight before came in 20 minutes early. ${no}`);
    expect(flight('JFK 10:59 N952JB')).toBe(`54 of 73 minutes came with the plane. But the record of this month shows no earlier flight by this plane. ${no}`);
    expect(flight('ORD 00:44 N637FR')).toBe('31 of 52 minutes came with the plane. The plane made up time on the way, and the record does not say which minutes those were. So it does not say where most of this delay began.');
    // the walk ends one flight earlier, but only 1 minute can be from before it. The other 14 are more than that flight was late
    expect(flight('ORD 17:00 N261NN')).toBe('All 15 minutes came with the plane. For up to 15 of them the record does not say where they are from, and they could make the difference. So it does not say where most of this delay began.');
    expect(flight('RIC 11:30 N476WN')).toBe('49 of 73 minutes came with the plane. For up to 16 of them the record does not say where they are from, and they could make the difference. So it does not say where most of this delay began.');
  });
  it('do so for a flight before the day as well', () => {
    expect(flight('LAS Sunday 13:04 N330TJ')).toBe('It had to land somewhere else first, and came in 13 h 22 min late. No reason is kept for such a flight.');
    expect(flight('BUF 06:32 N756US')).toBe('It was only 9 minutes late, and under 15 minutes no reason is kept.');
  });
  it('name a place only where the record has one, and every time it has', () => {
    for (const one of lateOnes) {
      const says = whyWords(one), origin = originOf(one).says;
      expect(/\bbegan (here|one|\d)/.test(says), says).toBe(origin === 'one');
      expect(says.endsWith('not say where most of this delay began.'), says).toBe(origin === 'unknown');
      expect(says.includes('No single flight brought most of it.'), says).toBe(origin === 'several');
    }
  });
  it('hold for every flight of the page, both ways', () => {
    for (const one of flights) for (const says of [whyWords(one), afterWords(one), questionWords(one.flight, 'upstream'), questionWords(one.flight, 'downstream')]) expect(says, one.flight).not.toMatch(/undefined|null|NaN|: \.| {2}|\b0 min|\b1 (minutes|flights)\b/);
    expect(afterWords(flightOf('BNA 05:40 N8910Q'))).toBe('The page finds 3 more flights that lost time because the plane came in late. The last of them, the 13:30 from San Diego to St. Louis, was 95 minutes late.');
    expect(afterWords(flightOf('DAL 11:50 N8910Q'))).toBe('The page finds one more flight that lost time because the plane came in late: the 13:30 from San Diego to St. Louis. It was 95 minutes late.');
    // the plane flew on, and the table of this page ends with the day
    expect(afterWords(flightOf('SLC 23:59 N615DN'))).toBe('The page finds no later flight on this day that lost time because of this one.');
  });
  it('count a time and the parts of a day as a person does', () => {
    expect([1, 45, 179, 180, 190].map((late) => lateWords(late, 'minute'))).toEqual(['1 minute late', '45 minutes late', '179 minutes late', '3 h late', '3 h 10 min late']);
    expect([lateWords(-3), lateWords(0)]).toEqual(['3 min early', 'on time']);
    expect([['16–20'], ['20–24', '16–20'], ['04–08', '16–20']].map(hourWords)).toEqual(['between 16:00 and 20:00', 'between 16:00 and 24:00', 'in 2 parts of the day']);
    expect(shownWords({ airport: 'LAX', hours: ['16–20'] })).toBe(' from Los Angeles between 16:00 and 20:00');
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
  it('draws the way of a plane from airport to airport, in the order it flew', () => {
    const { scale, disc } = sizesOf(740, 1), country = countryAt(scale), legs = legsOf(chainOf(example.flight), country, disc, 1);
    expect(legs.map(({ number, line }) => { const [, x1, y1, x2, y2] = /^M(\S+) (\S+)Q\S+ \S+ (\S+) (\S+)$/.exec(line)!.map(Number), at = (x: number, y: number) => airports[country.at.findIndex((one) => Math.hypot(one.x - x, one.y - y) < 0.01)]?.airport; return [number, at(x1!, y1!), at(x2!, y2!)]; }))
      .toEqual([[1, 'BNA', 'DCA'], [2, 'DCA', 'DAL'], [3, 'DAL', 'SAN'], [4, 'SAN', 'STL']]);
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
      if (one.turnedAway) expect(note, one.flight).toBe('had to land somewhere else first, no reason is kept');
      else if (one.handed === null) expect(note, one.flight).toBe('no reason is kept under 15 min');
      else if (!fresh.length) expect(note, one.flight).toBe('nothing new');
      else {
        expect(note, one.flight).toMatch(/^new: /);
        expect(notes.flatMap(({ line }) => line.flatMap(({ reason }) => reason ?? [])), one.flight).toEqual(fresh.map(({ reason }) => reason));
      }
    }
    expect(rowsOf(chainOf(several.flight), 38).map(({ notes }) => said(notes.map(({ line }) => line))).slice(0, 2)).toEqual(['no reason is kept under 15 min', 'new: airline 16 min']);
    expect(said(passedOn(example, 38))).toBe('81 min came with the plane');
  });
  it('say on one of them, and only when it is asked, that most of the delay began there', () => {
    const notes = (one: Flight) => rowsOf(chainOf(one.flight), 38, originOf(one)).map(({ notes }) => said(notes.map(({ line }) => line)));
    expect(notes(example)).toEqual(['most of it began here: airline 48 min, air traffic 8 min', 'new: airline 15 min', 'new: airline 7 min', 'new: air traffic 8 min, airline 6 min']);
    expect(notes(flightOf('OMA 10:00 N298WN'))[0]).toBe('it began here: airline 4 h 1 min');
    for (const one of [several, unknown]) expect(notes(one).join(), one.flight).not.toContain('began');
  });
  it('take more lines before a word leaves its row, and grow with them', () => {
    for (const width of [38, 26, 18, 11]) for (const day of days) {
      const long = width - LEFT - RIGHT;
      for (const { one, when, late, way, together, lateAt, ways, bar, notes, height } of rowsOf(day, width, originOf(day.at(-1)!))) {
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
    await page.pick('SAN');
    expect((await now(page)).asks).toEqual({ walk: undefined, airport: 'SAN', hours: [] });
    expect((await now(page)).says).toBe('115 of 317 flights from San Diego came in 15 minutes late or more. The lines go to where they flew. Now choose a flight.');
    await page.ask(example.flight);
    const why = await now(page);
    expect(why.asks.walk).toMatchObject({ seed: example.flight, derivation: 'upstream' });
    // the library follows the plane through the table, and finds what the page's own walk finds
    expect([...why.asks.walk!.ids].sort()).toEqual(wayTo(example).map(({ flight }) => flight).filter((one) => why.asks.walk!.ids.includes(one)).sort());
    expect(why.says).toBe('The numbers follow the plane from flight to flight.');
    await page.ask('DCA 09:05 N8910Q');
    expect((await now(page)).says).toBe('The numbers follow the plane from flight to flight. 3 and 4 are not part of the answer.');
    await page.ask('DCA 09:05 N8910Q', 'downstream');
    expect((await now(page)).says).toBe('The numbers follow the plane from flight to flight. 1 is not part of the answer.');
    await page.letGo();
    const last = await now(page);
    // the airport is still picked, so the list is the one the person came from
    expect(last.asks).toEqual({ walk: undefined, airport: 'SAN', hours: [] });
    expect(history(last)).toEqual(['Flights from San Diego person', 'Why was the 13:30 from San Diego to St. Louis late? person', 'Why was the 09:05 from Washington (DCA) to Dallas late? person', 'What came after the 09:05 from Washington (DCA) to Dallas? person', 'Back to the list person']);
    // a step back asks again
    await page.view.seek(last.state.commits[1]!.id);
    expect((await now(page)).asks.walk?.seed).toBe(example.flight);
    // a plane whose other flights were not late
    await page.ask('CLE 00:40 N660FR');
    expect((await now(page)).says).toBe('This is the way it flew. The page finds no other late flight on this day that is connected to it.');
    page.agent.dispose();
  });
  it('follows every plane as far as the walk of this page does', async () => {
    const page = openFlights();
    for (const one of [example, several, unknown, flightOf('SJU 01:00 N17420'), flightOf('DTW 06:10 N543EA'), flightOf('JFK 06:59 N330TJ')]) for (const way of ['upstream', 'downstream'] as const) {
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
      async (page) => { await page.pick('SAN'); await hour(page, '12–16'); },
      async (page) => { await page.pick('SAN'); await hour(page, '04–08'); },
      async (page) => { await page.pick('LAS'); await hour(page, '16–20', '20–24'); },
      (page) => page.ask('DAL 11:50 N8910Q'),
      async (page) => { await page.pick('SAN'); await page.ask(example.flight, 'downstream'); },
      async (page) => { await page.pick('CLT'); await page.ask(unknown.flight); },
    ];
    for (const [i, start] of starts.entries()) for (const [question, one] of [example, several, unknown].entries()) {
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
      'Why was the 13:30 from San Diego to St. Louis late? Most of it began with the 05:40 to Washington (DCA), 3 flights earlier. The numbers follow the plane.',
      'Is there always one cause? No. This plane was 1 minute late with the 06:00, and 90 minutes late with the 20:45. New minutes came up on all 6 flights after the first.',
      'Does the record always know? No. Here it does not say where most of the delay began. That is so for 1,540 of the 6,859 late flights.',
    ]);
    expect([example, several, unknown].map((one) => originOf(one).says)).toEqual(['one', 'several', 'unknown']);
    page.agent.dispose();
  });
  it('leaves its reasons in the history, under its own name', async () => {
    const page = openFlights();
    expect(await run(page, 0)).toBe(3);
    const last = await now(page);
    expect(history(last)).toEqual(['Flights from San Diego agent', 'Flights between 12:00 and 16:00 agent', 'Why was the 13:30 from San Diego to St. Louis late? agent']);
    expect(last.state.commits.map(({ intent }) => intent)).toEqual(['it left from San Diego', 'it was planned for 13:30', 'this is the one']);
    expect(last.state.commits.map(({ viewId }) => viewId)).toEqual([MAP, HOURS, chain.edges]);
    page.agent.dispose();
  });
});
