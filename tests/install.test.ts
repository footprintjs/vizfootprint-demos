/** The page `web/site/install`: what is only there because of what, the tables made of it, the words, and the scripted agent. */
import { vizAsTools } from 'vizfootprint';
import { describe, expect, it } from 'vitest';
import install from '../data/npm/axios.json';
import { questionsOn } from '../web/site/install/guide';
import { comesWith, holdersOf, type Need } from '../web/site/install/holds';
import { boxesOf, boxOf, heldBy, holders, LEVELS, neededBy, needs, needsOf, packageIn, packageOf, packages, places, roomOf, roomWords } from '../web/site/install/packages';
import { map, openInstall, YEARS, type Install } from '../web/site/install/session';
import { answers, facts, largest, nowWords, oldest, stepWords, wayTo } from '../web/site/install/words';
import { stepBefore, travelOf } from '../web/site/network-page/steps';

const names = packages.map(({ name }) => name);
const pairs = install.needs as unknown as readonly Need[];

/** The same numbers every time. */
function dice(seed: number) {
  let at = seed;
  return (sides: number) => { at = (at * 1103515245 + 12345) % 2 ** 31; return Math.floor((at / 2 ** 31) * sides); };
}
/** Every way from `first` to `last` that passes no package twice. */
function ways(first: string, last: string, all: readonly Need[], way: readonly string[] = [first]): (readonly string[])[] {
  if (first === last) return [way];
  return all.flatMap(([from, to]) => (from === first && !way.includes(to) ? ways(to, last, all, [...way, to]) : []));
}
/** The packages on every way there, in the order they come in: what holds it, found without leaving anything out. */
function onEveryWay(first: string, last: string, all: readonly Need[]): readonly string[] {
  const [one, ...more] = ways(first, last, all);
  return one!.slice(1, -1).filter((name) => more.every((way) => way.includes(name)));
}

describe('what holds what', () => {
  it('is what stands on every way there, outermost first, also where packages need each other in a circle', () => {
    let held = 0, circles = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const roll = dice(seed), all = Array.from({ length: 3 + roll(5) }, (_, i) => `p${i}`);
      const some: Need[] = Array.from({ length: all.length + roll(6) }, () => [all[roll(all.length)]!, all[roll(all.length)]!] as const).filter(([from, to]) => from !== to);
      const found = holdersOf('p0', some);
      expect([...found.keys()].sort(), `seed ${seed}`).toEqual([...comesWith('p0', some)].sort());
      for (const [name, by] of found) expect(by, `seed ${seed}, ${name}`).toEqual(name === 'p0' ? [] : onEveryWay('p0', name, some));
      held += [...found.values()].flat().length;
      circles += some.some(([from, to]) => comesWith(to, some).has(from)) ? 1 : 0;
    }
    // the trials are worth something only when there was something to hold, and a circle to get lost in
    expect(held).toBeGreaterThan(200);
    expect(circles).toBeGreaterThan(100);
  });
  it('is right for this install, package by package', () => {
    for (const name of names) expect(holders.get(name), name).toEqual(name === 'axios' ? [] : onEveryWay('axios', name, pairs));
  });
});

describe('the data', () => {
  it('has every package once, and nothing that nobody needs', () => {
    expect(new Set(names).size).toBe(names.length);
    expect([...comesWith('axios', pairs)].sort()).toEqual([...names].sort());
    for (const { from, to } of needs) expect(names).toEqual(expect.arrayContaining([from, to]));
  });
  it('says what the page says about it', () => {
    expect([names.length, needs.length]).toEqual([26, 38]);
    expect(roomOf(names)).toEqual({ bytes: 3_222_917, unsaid: 2 });
    expect([largest().name, oldest().name, oldest().year]).toEqual(['mime-db', 'delayed-stream', '2015']);
  });
  it('keeps a size that nobody states apart from a size of nothing', () => {
    const unsaid = packages.filter(({ bytes }) => bytes === null).map(({ name }) => name);
    expect(unsaid).toEqual(['asynckit', 'delayed-stream']);
    for (const name of unsaid) {
      expect(places.find(({ place }) => place === name)).toMatchObject({ size: 'size not stated', bytes: null });
      expect(facts(name)).toContainEqual(['Size', 'not stated']);
    }
    expect(roomWords(['axios', 'asynckit'])).toMatch(/ KB or more$/);
    expect(roomWords(['axios', 'hasown'])).toMatch(/ KB together$/);
  });
});

describe('the places on the map', () => {
  it('are one for each package, and one for each package that holds others', () => {
    const boxes = names.filter((name) => name !== 'axios' && heldBy(name).length).map(boxOf);
    expect(places.map(({ place }) => place).sort()).toEqual([...names, ...boxes].sort());
    for (const { place, more } of places) expect(more !== null, place).toBe(boxes.includes(place));
  });
  it('put a package into the boxes of all that hold it, and the package a box is named by beside the others in it', () => {
    for (const name of names) {
      const row = places.find(({ place }) => place === name)!;
      expect(LEVELS.map((level) => row[level]).filter((box) => box !== null).map((box) => packageIn(box!))).toEqual([...holders.get(name)!, ...(name !== 'axios' && heldBy(name).length ? [name] : [])]);
    }
  });
  it('give a box the room of all that is in it', () => {
    for (const { place, package: name, more, size } of places) {
      if (more === null) continue;
      const inside = names.filter((one) => boxesOf(one).includes(place));
      expect([more, size]).toEqual([`+${inside.length - 1}`, roomWords(inside)]);
      expect(inside).toContain(name);
    }
  });
});

describe('the words', () => {
  it('tell a way that is there, and none is shorter', () => {
    for (const name of names) {
      const way = wayTo(name);
      expect([way[0], way.at(-1)]).toEqual(['axios', name]);
      way.slice(1).forEach((to, i) => expect(needsOf(way[i]!), `${way[i]} > ${to}`).toContain(to));
      expect(way.length, name).toBe(Math.min(...ways('axios', name, pairs).map((one) => one.length)));
    }
  });
  it('answer the three questions', () => {
    expect(answers.why('math-intrinsics')).toBe('axios needs form-data, which needs es-set-tostringtag, which needs get-intrinsic, which needs math-intrinsics. Nothing else here needs it.');
    expect(answers.why('hasown')).toMatch(/^axios needs form-data, which needs hasown\. 2 others here need it too\.$/);
    expect(neededBy('hasown')).toHaveLength(3);
    // two of the 25 do not say how large they are, and one of them could be the largest
    expect(answers.room()).toBe('mime-db, with 205.5 KB, of the 23 that state a size. axios needs form-data, which needs mime-types, which needs mime-db.');
    expect(answers.oldest()).toBe('delayed-stream, from 30 April 2015. axios needs form-data, which needs combined-stream, which needs delayed-stream.');
  });
  it('say what is open, or what is picked and why it is there', () => {
    expect(nowWords(undefined, undefined)).toBe('axios and 25 more: 3,222.9 KB or more. Press a box to see what is in it.');
    expect(nowWords(undefined, 'form-data +19')).toBe('form-data and 19 more: 571.7 KB or more. The 19 are only here because of form-data.');
    expect(nowWords(undefined, 'mime-types +1')).toBe('mime-types and 1 more: 223.8 KB together. The other one is only here because of mime-types.');
    expect(nowWords('mime-db', 'mime-types +1')).toMatch(/^mime-db: 205\.5 KB in \d+ files\. It is only here because of form-data and mime-types\.$/);
    expect(nowWords('follow-redirects', undefined)).toMatch(/ It comes even if you leave out any other one\.$/);
    expect(nowWords('axios', undefined)).toMatch(/ It is the one you asked for\.$/);
  });
  it('have a line for every step, also for one that lets go', () => {
    const step = (viewId: string, field: string | undefined, value: unknown) => ({ viewId, field, value }) as Parameters<typeof stepWords>[0];
    expect(stepWords(step(map.nodes, 'inside', 'form-data +19'))).toBe('Opened form-data +19');
    expect(stepWords(step(map.nodes, 'place', 'hasown'))).toBe('Picked hasown');
    expect(stepWords(step(map.nodes, 'place', null))).toBe('Went to the first map');
    // to pick the box that is open is what the chart does to let go of a package in it
    expect(stepWords(step(map.nodes, 'inside', 'form-data +19'), step(map.nodes, 'place', 'hasown'))).toBe('Let go of hasown');
    expect(stepWords(step(map.nodes, 'inside', 'form-data +19'), step(map.nodes, 'place', 'ms'))).toBe('Opened form-data +19');
    // on the first map no box is open, so there it is to pick nothing. Out of a box that is the way back
    expect(stepWords(step(map.nodes, 'place', null), step(map.nodes, 'place', 'axios'))).toBe('Let go of axios');
    expect(stepWords(step(map.nodes, 'place', null), step(map.nodes, 'place', 'hasown'))).toBe('Went to the first map');
    expect(stepWords(step(map.nodes, 'inside', null), step(map.nodes, 'inside', 'form-data +19'))).toBe('Went to the first map');
    // a step after one that let go has a step before it with no value
    expect(stepWords(step(map.nodes, 'inside', 'form-data +19'), step(map.nodes, 'place', null))).toBe('Opened form-data +19');
    expect(stepWords(step(YEARS, 'year', '2015'))).toBe('Lit what is from 2015');
    expect(stepWords(step(YEARS, 'year', null))).toBe('Let go of the year');
  });
});

describe('the page’s one session', () => {
  const emit = ({ view }: Install, field: string, rawValue: string | null) => view.emit(map.nodes, { rawValue, encoding: { kind: 'point', field } });
  async function shown({ view, maps }: Install) {
    await view.refresh();
    if (maps.getState().status === 'loading') await new Promise<void>((ready) => { const off = maps.subscribe(() => { if (maps.getState().status !== 'loading') { off(); ready(); } }); });
    const now = maps.getState();
    if (now.status !== 'ready') throw new Error(now.status);
    return { path: now.map.path.map(String), boxes: now.map.nodes.filter(({ beside }) => !beside).map(({ key }) => String(key)) };
  }

  it('shows in each box what the tables say is in it, and no more', async () => {
    const page = openInstall();
    expect((await shown(page)).boxes.sort()).toEqual(places.filter((row) => row.inside === null || (row.more !== null && row.deeper === null)).map(({ place }) => place).sort());
    for (const box of places.filter(({ more }) => more !== null)) {
      const path = LEVELS.map((level) => box[level]).filter((one) => one !== null), at = path.length;
      await emit(page, LEVELS[at - 1]!, box.place);
      const { path: open, boxes } = await shown(page);
      expect(open).toEqual(path);
      // what stands in this box and in no deeper one, and the boxes right in it
      expect(boxes.sort(), box.place).toEqual(places.filter((row) => row !== box && row[LEVELS[at - 1]!] === box.place && (at === LEVELS.length || row[LEVELS[at]!] === null || (row.more !== null && (at + 1 === LEVELS.length || row[LEVELS[at + 1]!] === null)))).map(({ place }) => place).sort());
    }
    page.agent.dispose();
  });

  it('lets the scripted agent answer each question from wherever a person left the page', async () => {
    /** The press that opens this box, or picks this package. */
    const pressOn = (row: (typeof places)[number]) => [row.more === null ? 'place' : LEVELS[LEVELS.filter((level) => row[level] !== null).length - 1]!, row.place] as const;
    const starts: readonly (readonly [field: string, value: string | null])[] = [['place', null], ...places.map(pressOn)];
    const ends = ['math-intrinsics', largest().name, oldest().name];
    expect(starts).toHaveLength(places.length + 1);
    for (const [field, value] of starts) for (const [i, name] of ends.entries()) {
      const page = openInstall(), tools = vizAsTools(page.session, { as: 'agent' }), where = `${value} > ${name}`;
      if (value !== null) await emit(page, field, value);
      await page.view.refresh();
      const before = page.view.getState().commits.length, boxes: string[] = [];
      await questionsOn(page)[i]!.script(async (one) => {
        const to = 'value' in one ? one.value : undefined;
        if (one.viewId === map.nodes) {
          const { path, boxes } = await shown(page);
          // a press is one a person could make: what is pressed stands on the map that is open
          if (to !== null) expect(boxes, where).toContain(to);
          // and it leaves a box only when that one is not on the way
          else expect(boxesOf(name).slice(0, path.length), where).not.toEqual(path);
        }
        const { ok } = (await tools.call('viz.dispatch', { verb: 'select', ...one })) as unknown as { readonly ok: boolean };
        expect(ok, where).toBe(true);
        boxes.push(String(to));
        await page.view.refresh();
      });
      const { path } = await shown(page), { selections, commits } = page.view.getState();
      expect(path, where).toEqual(boxesOf(name));
      expect(selections.find(({ viewId }) => viewId === map.nodes), where).toMatchObject({ field: 'place', value: name });
      expect(commits.length - before, where).toBe(boxes.length);
      page.agent.dispose();
    }
  });

  it('tells a person’s own steps as they were made', async () => {
    const page = openInstall();
    await emit(page, 'inside', 'form-data +19');
    await emit(page, 'place', 'hasown');
    await page.view.emit(YEARS, { rawValue: '2024', encoding: { kind: 'point', field: 'year' } });
    await emit(page, 'inside', 'form-data +19');
    await emit(page, 'place', null);
    await emit(page, 'inside', 'https-proxy-agent +3');
    await page.view.refresh();
    const state = page.view.getState();
    expect(travelOf(state).explore.bars.map(({ id }) => {
      const step = state.commits.find((one) => one.id === id)!;
      return stepWords(step, stepBefore(state.commits, step));
    })).toEqual(['Opened form-data +19', 'Picked hasown', 'Lit what is from 2024', 'Let go of hasown', 'Went to the first map', 'Opened https-proxy-agent +3']);
    page.agent.dispose();
  });

  it('has an answer that names what the agent ends on', () => {
    const page = openInstall();
    expect(questionsOn(page).map(({ answer }) => answer().includes('needs'))).toEqual([true, true, true]);
    expect(packageOf('axios').version).toBe(install.packages.find(({ name }) => name === 'axios')!.version);
    page.agent.dispose();
  });
});
