/** The page `web/site/recipes/recall`: the made-up tables, its own layout, what a press asks, what was found out, and the scripted agent. */
import { vizAsTools } from 'vizfootprint';
import { networkMap } from 'vizfootprint/analysis';
import { describe, expect, it } from 'vitest';
import { travelOf } from '../web/site/network-page/steps';
import { kinds, map, placeOf, places, reports, trips } from '../web/site/recipes/recall/chain';
import { columnLayout } from '../web/site/recipes/recall/columnLayout';
import { foundBy, leadsTo, placesOn, suspects, walkNow } from '../web/site/recipes/recall/found';
import { questionsOn } from '../web/site/recipes/recall/guide';
import { openRecall, questionOf, type Direction, type Recall } from '../web/site/recipes/recall/session';
import { MARGIN, sizesOf } from '../web/site/recipes/recall/sizes';
import { nowWords, placeWords, shelfWords, stepWords } from '../web/site/recipes/recall/words';

const names = places.map(({ place }) => place);
/** All that lies on the way from this place, or on the way to it, found without the library. */
function follow(place: string, way: Direction, seen: ReadonlySet<string> = new Set()): ReadonlySet<string> {
  const next = trips.flatMap(({ from, to }) => (way === 'downstream' ? (from === place ? [to] : []) : (to === place ? [from] : [])));
  return next.reduce((all, one) => (all.has(one) ? all : follow(one, way, new Set([...all, one]))), seen);
}
const inOrder = (all: ReadonlySet<string>) => names.filter((name) => all.has(name));

async function now({ view }: Recall) {
  await view.refresh();
  const state = view.getState(), walk = walkNow(state), found = foundBy(state);
  return { state, walk, found, says: nowWords(walk, found) };
}
const history = ({ state }: Awaited<ReturnType<typeof now>>) => travelOf(state).explore.bars.map(({ id, writer }) => `${stepWords(state.commits.find((one) => one.id === id)!)} ${writer}`);

describe('the made-up tables', () => {
  it('name each place once, and let every box go from one kind of place to the next', () => {
    expect(new Set(names).size).toBe(names.length);
    const column = (name: string) => kinds.findIndex(({ kind }) => kind === placeOf(name).kind);
    for (const { from, to } of trips) expect(column(to) - column(from), `${from} > ${to}`).toBe(1);
    // nothing stands on the map alone
    for (const name of names) expect(trips.some(({ from, to }) => from === name || to === name), name).toBe(true);
  });
  it('have one field, and no other place, that leads to every report', () => {
    expect(reports).toEqual(['Station', 'School']);
    const both = names.filter((name) => reports.every((report) => follow(report, 'upstream').has(name)));
    expect(both).toEqual(['River field']);
  });
});

describe('the layout of this page', () => {
  const columnOf = places.map(({ kind }) => kinds.findIndex((one) => one.kind === kind));
  const drawnIn = (room: number, em: number) => {
    const sizes = sizesOf(room, em), { width, height, across, apart } = sizes;
    const answer = networkMap(columnLayout(columnOf, across, apart), { nodes: places.map(() => ({ width, height })), edges: [], directed: true });
    if ('rejected' in answer) throw new Error(answer.rejected);
    return { sizes, answer, places: answer.places.map((place) => place!) };
  };
  it('puts each kind in a column of its own, in the order of the table, and no place on another', () => {
    for (const [room, em] of [[1264, 1], [800, 1], [799, 1], [335, 1], [240, 1], [1100, 2], [300, 2]] as const) {
      const { sizes: { width, height, apart, across }, answer, places: at } = drawnIn(room, em), where = `${room} at ${em}`;
      expect(answer.width, where).toBeCloseTo(across);
      expect(answer.height, where).toBeCloseTo(8 * height + 7 * apart);
      const xs = kinds.map((_, column) => at.filter((__, i) => columnOf[i] === column).map(({ x }) => x));
      for (const column of xs) expect(new Set(column).size, where).toBe(1);
      const gaps = xs.slice(1).map(([x], i) => x! - xs[i]![0]! - width);
      for (const gap of gaps) expect(gap, where).toBeCloseTo(gaps[0]!);
      expect(gaps[0], where).toBeGreaterThan(17 * em);
      at.forEach(({ x, y }, i) => at.slice(i + 1).forEach((other) => { if (other.x === x) expect(other.y - y, where).toBeGreaterThanOrEqual(height + apart - 0.001); }));
    }
  });
  it('takes no more than the room there is, down to a phone of 360 pixels', () => {
    for (let room = 334; room <= 1400; room++) expect(sizesOf(room, 1).across + 2 * MARGIN, String(room)).toBeCloseTo(room);
    expect(sizesOf(300, 1).across + 2 * MARGIN).toBeGreaterThan(300);
  });
});

describe('a press on the map', () => {
  it('finds all that leads to a place, or all that it reaches, from every place', async () => {
    const page = openRecall();
    for (const name of names) for (const way of ['upstream', 'downstream'] as const) {
      await page.ask(name, way);
      const { walk, says } = await now(page);
      expect(walk, `${name} ${way}`).toMatchObject({ seed: name, derivation: way });
      expect(placesOn(walk!).map(({ place }) => place), `${name} ${way}`).toEqual(inOrder(follow(name, way)));
      expect(says, `${name} ${way}`).not.toMatch(/undefined|null|NaN|\b1 (places|shops)\b|: \.| {2}/);
    }
    page.agent.dispose();
  });
  it('asks a shop where its salad comes from, and every other place who gets it', () => {
    for (const { place, kind } of places) expect(questionOf(place)).toBe(kind === 'shop' ? 'upstream' : 'downstream');
  });

  it('tells the story in three presses, each one step', async () => {
    const page = openRecall();
    expect((await now(page)).says).toBe('Station and School have sick guests. Press one of them to see what leads there.');
    await page.ask('Station');
    const first = await now(page);
    expect(first.says).toBe('4 places lead to Station. Now press School.');
    expect(suspects(first.found)).toBeUndefined();
    await page.ask('School');
    const second = await now(page);
    expect(second.says).toBe('Only River field leads to both Station and School. Press it to see who else got its lettuce.');
    expect(suspects(second.found)!.map(({ place }) => place)).toEqual(['River field']);
    expect(names.filter((name) => leadsTo(second.found, name) === 1)).toEqual(['Hill field', 'Lake field', 'Kitchen 1', 'Kitchen 2', 'Truck 1', 'Truck 2']);
    await page.ask('River field');
    const third = await now(page);
    expect(third.says).toBe('River field reaches 6 shops. Station and School know already, so call Airport, Beach, Hospital and Market.');
    expect(history(third)).toEqual(['What leads to Station? person', 'What leads to School? person', 'Who gets what River field sends? person']);
    page.agent.dispose();
  });
  it('keeps what was found on the way to a step, and nothing that comes after it', async () => {
    const page = openRecall(), ids: string[] = [];
    for (const place of ['Station', 'Hill field', 'School']) { await page.ask(place); ids.push((await now(page)).state.cursor!); }
    // going to another place loses nothing, and the order of the reports does not matter
    expect([...(await now(page)).found.keys()]).toEqual(['Station', 'School']);
    await page.view.seek(ids[1]!);
    expect([...(await now(page)).found.keys()]).toEqual(['Station']);
    expect((await now(page)).says).toBe('Hill field reaches 3 shops: Airport, Beach and Station.');
    // another way from here: what was found on the path that was left is not known on this one
    await page.ask('Market');
    const other = await now(page);
    expect([...other.found.keys()]).toEqual(['Station']);
    expect(other.says).toBe('7 places lead to Market: River field, Lake field, Mill field, Kitchen 2, Kitchen 3, Truck 2 and Truck 3.');
    page.agent.dispose();
  });
  it('lets go when the same question is asked again, and keeps what it found', async () => {
    const page = openRecall();
    await page.ask('Station');
    await page.ask('Station');
    const { walk, found, state, says } = await now(page);
    expect(walk).toBeUndefined();
    expect([...found.keys()]).toEqual(['Station']);
    expect(says).toBe('Station and School have sick guests. Press one of them to see what leads there.');
    expect(history({ state } as Awaited<ReturnType<typeof now>>)).toEqual(['What leads to Station? person', 'Let go person']);
    // with nothing to let go of there is no step
    await page.letGo();
    expect((await now(page)).state.commits).toHaveLength(2);
    page.agent.dispose();
  });
});

describe('the words', () => {
  it('say all of a place that its picture shows', async () => {
    const page = openRecall();
    const at = async (name: string) => placeWords(placeOf(name), (await now(page)).found);
    expect(await at('River field')).toBe('River field, a field, it grows lettuce');
    expect(await at('Station')).toBe('Station, a shop, 3 sick guests, 4 boxes on the shelf');
    await page.ask('Station');
    await page.ask('School');
    expect(await at('River field')).toBe('River field, a field, it grows lettuce, it leads to Station and School');
    expect(await at('Truck 1')).toBe('Truck 1, a truck, it leads to Station');
    expect(await at('Truck 3')).toBe('Truck 3, a truck');
    page.agent.dispose();
  });
  it('say it when a way ends', async () => {
    const page = openRecall();
    await page.ask('Airport', 'downstream');
    expect((await now(page)).says).toBe('Airport sends nothing on. The salad is eaten there.');
    await page.ask('Mill field', 'upstream');
    expect((await now(page)).says).toBe('Nothing leads to Mill field. The salad begins there.');
    page.agent.dispose();
  });
});

describe('the words about the shelves', () => {
  const shops = (from?: string) => places.filter(({ place, kind }) => kind === 'shop' && (from === undefined || follow(from, 'downstream').has(place)));
  const press = 'A press on a bar asks what leads to that shop.';
  it('count the boxes in the shops a place reaches, and those in shops that do not know yet', () => {
    expect(shelfWords(undefined, shops())).toBe(`70 boxes in 8 shops. Press a field, and only the shops that got something from it stay. ${press}`);
    expect(shelfWords('River field', shops('River field'))).toBe(`River field reaches 51 boxes in 6 shops. 42 boxes are in shops that do not know yet. ${press}`);
  });
  it('speak of no bar where there is none', () => {
    for (const { place } of shops()) expect(shelfWords(place, shops(place))).toBe(`${place} sends nothing on, so there is no shelf to show.`);
  });
});

describe('the scripted agent', () => {
  /** Runs a script with the tool alone, without an arrow. */
  async function run(page: Recall, question: number): Promise<string[]> {
    const tools = vizAsTools(page.session, { as: 'agent' }), pressed: string[] = [];
    await questionsOn(page)[question]!.script(async (one) => {
      if (!('seed' in one)) throw new Error('every press of this agent asks about a place');
      // never what the map shows already
      expect((await now(page)).walk).not.toMatchObject({ seed: one.seed, derivation: one.walk.derivation });
      const { ok } = (await tools.call('viz.dispatch', { verb: 'select', ...one })) as unknown as { readonly ok: boolean };
      expect(ok).toBe(true);
      pressed.push(String(one.seed));
      await page.view.refresh();
    });
    return pressed;
  }
  it('answers both questions, from wherever a person left the page', async () => {
    type Asked = readonly [place: string, way?: Direction];
    const [station, school, field]: readonly Asked[] = [['Station'], ['School'], ['River field']];
    // both questions about every place, also the one its press does not ask
    const each = names.flatMap((name) => (['upstream', 'downstream'] as const).map((way): Asked => [name, way]));
    const starts: readonly (readonly Asked[])[] = [[], ...each.map((one) => [one]), ...each.map((one) => [station!, school!, one]), [school!, station!], [station!, school!, field!, field!]];
    for (const start of starts) for (const question of [0, 1]) {
      const page = openRecall(), where = `${start.map((one) => one.join(' ')).join(', ')} > ${question}`;
      for (const one of start) await page.ask(...one);
      await page.view.refresh();
      const pressed = await run(page, question), { walk, found, says } = await now(page);
      expect(suspects(found)!.map(({ place }) => place), where).toEqual(['River field']);
      expect(questionsOn(page)[question]!.answer(), where).toBe(says);
      if (question) {
        expect(says, where).toMatch(/^River field reaches 6 shops\. /);
        expect(walk, where).toMatchObject({ seed: 'River field', derivation: 'downstream' });
      } else {
        expect(says, where).toMatch(/^Only River field leads to both /);
        expect(reports, where).toContain(walk!.seed);
      }
      // it presses nothing twice, and never more than the three presses of the story
      expect(new Set(pressed).size, where).toBe(pressed.length);
      expect(pressed.length, where).toBeLessThanOrEqual(3);
      page.agent.dispose();
    }
  });
  it('leaves its reasons in the history, under its own name', async () => {
    const page = openRecall();
    expect(await run(page, 1)).toEqual(['Station', 'School', 'River field']);
    const last = await now(page);
    expect(history(last)).toEqual(['What leads to Station? agent', 'What leads to School? agent', 'Who gets what River field sends? agent']);
    expect(last.state.commits.map(({ intent }) => intent)).toEqual(['guests are sick there', 'guests are sick there', 'it leads to every report']);
    expect(last.state.commits.every(({ viewId }) => viewId === map.edges)).toBe(true);
    page.agent.dispose();
  });
});
