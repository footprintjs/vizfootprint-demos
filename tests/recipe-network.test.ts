/** The café network of `web/site/recipes/network`: its data, its three arrangements, its session and its words. */
import { describe, expect, it } from 'vitest';
import { held, stepBefore, travelOf } from '../web/site/network-page/steps';
import { placements, type PlacementName } from '../web/site/recipes/network/places';
import { boxOf, network, planOf } from '../web/site/recipes/network/plan';
import { inside, openCafe, views, type Cafe } from '../web/site/recipes/network/session';
import { faults, lines, places, things } from '../web/site/recipes/network/shop';
import { boxWords, faultWords, insideWords, pickWords, reachedBy, stepWords, walkWords } from '../web/site/recipes/network/words';

const names = things.map(({ thing }) => thing);
const settle = () => new Promise((done) => { setTimeout(done, 0); });
const stateOf = async ({ view }: Cafe) => { await view.refresh(); return view.getState(); };
/** The history as the page shows it. */
const told = (state: Awaited<ReturnType<typeof stateOf>>) => travelOf(state).explore.bars.map(({ id }) => {
  const step = state.commits.find((one) => one.id === id)!;
  return stepWords(step, stepBefore(state.commits, step));
});

describe('the café', () => {
  it('names each thing once and draws each line once, between two things of the table', () => {
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(lines.map(({ from, to }) => `${from}>${to}`)).size).toBe(lines.length);
    for (const { from, to } of lines) expect(names).toEqual(expect.arrayContaining([from, to]));
  });
  it('has every supplier ready before what it supplies', () => {
    const ready = new Map(things.map((thing) => [thing.thing, thing.ready]));
    for (const { from, to } of lines) expect(ready.get(from), `${from} > ${to}`).toBeLessThan(ready.get(to)!);
  });
});

describe('the arrangements', () => {
  const boxes = { desk: [732, 1], phone: [315, 1], 'large text': [1100, 2] } as const;
  const all = (Object.keys(placements) as PlacementName[]).flatMap((name) => Object.entries(boxes).map(([where, [room, em]]) => [name, where, room, em] as const));
  /** The places of a layout for the boxes the page uses, as the chart asks for them. */
  const placesOf = (name: PlacementName, room: number, em: number) => {
    const { layout, rowOf } = placements[name];
    return planOf(layout, boxOf(room, em, rowOf ? 1 : 0));
  };

  it.each(all)('%s, %s: every box is whole and apart from the others', (name, _where, room, em) => {
    const { box, picture, width, height } = placesOf(name, room, em);
    expect(picture.nodes.map(({ key }) => key)).toEqual(names);
    for (const a of picture.nodes) {
      expect(a.x - box.width / 2).toBeGreaterThan(0);
      expect(a.x + box.width / 2).toBeLessThan(width);
      expect(a.y - box.height / 2).toBeGreaterThan(0);
      expect(a.y + box.height / 2).toBeLessThan(height);
      for (const b of picture.nodes) {
        if (a !== b) expect(Math.max(Math.abs(a.x - b.x) - box.width, Math.abs(a.y - b.y) - box.height), `${a.key}, ${b.key}`).toBeGreaterThan(16);
      }
    }
  });
  it('gives a phone smaller boxes, large text larger ones, and a box with its row more height', () => {
    expect(boxOf(315, 1).width).toBeLessThan(boxOf(732, 1).width);
    expect(boxOf(1100, 2)).toEqual({ width: 2 * boxOf(315, 1).width, height: 80, text: 24 });
    expect(boxOf(732, 1, 1).height).toBeGreaterThan(boxOf(732, 1).height);
  });
  it.each([732, 315])('layers: no line runs behind a box, and every line leads down, in a room of %i', (room) => {
    const { picture } = placesOf('layers', room, 1);
    expect(picture.counts.edgesBehindNodes).toBe(0);
    const y = new Map(picture.nodes.map((node) => [node.key, node.y]));
    for (const { from, to } of lines) expect(y.get(from)!).toBeLessThan(y.get(to)!);
  });
  it('grid: a row is one department, and each box says which', () => {
    const { picture } = placesOf('grid', 732, 1);
    const rows = new Map<string, Set<number>>();
    things.forEach((thing, i) => rows.set(placements.grid.rowOf!(thing), (rows.get(thing.department) ?? new Set()).add(Math.round(picture.nodes[i]!.y))));
    expect([...rows.keys()]).toEqual([...new Set(things.map(({ department }) => department))]);
    expect([...rows.values()].map(({ size }) => size)).toEqual([...rows].map(() => 1));
  });
  it('clock: a later hour stands lower, and each box says its hour', () => {
    const { picture } = placesOf('clock', 732, 1);
    things.forEach((a, i) => things.forEach((b, j) => {
      expect(Math.sign(Math.round(picture.nodes[i]!.y - picture.nodes[j]!.y))).toBe(Math.sign(a.ready - b.ready));
    }));
    expect(things.map(placements.clock.rowOf!)).toEqual(things.map(({ ready }) => `${String(ready).padStart(2, '0')}:00`));
  });
  it('shows the file that places it', () => {
    const named = { layers: 'inLayers', grid: 'inGrid', clock: 'byTheClock' };
    for (const [name, { code }] of Object.entries(placements)) expect(code).toContain(`export const ${named[name as PlacementName]}: NetworkLayout`);
  });
});

/** Everything a person gets to by following the lines, found without the library. */
function follow(seed: string, way: 'upstream' | 'downstream'): string[] {
  const found = new Set([seed]);
  for (const name of found) for (const { from, to } of lines) {
    if (way === 'downstream' && from === name) found.add(to);
    if (way === 'upstream' && to === name) found.add(from);
  }
  return names.filter((name) => name !== seed && found.has(name));
}

describe('the session', () => {
  const { picture } = planOf(placements.layers.layout, boxOf(732, 1));
  const node = (name: string) => network.nodes.findIndex(({ key }) => key === name);

  it('opens with one step, by the page', async () => {
    const state = await stateOf(await openCafe());
    expect(told(state)).toEqual(['Picked Water filter']);
    expect(travelOf(state).explore.bars.map(({ writer }) => writer)).toEqual(['system']);
  });
  it('finds what a person finds by following the lines, both ways, from every thing', async () => {
    const cafe = await openCafe();
    for (const name of names) for (const derivation of ['upstream', 'downstream'] as const) {
      await cafe.act({ kind: 'walk', mark: { node: node(name) }, walk: { derivation } }, picture);
      const { walk } = held((await stateOf(cafe)).selections, views.edges);
      expect(reachedBy(walk!), `${name} ${derivation}`).toEqual(follow(name, derivation));
    }
  });
  it('files a pick, a walk and letting go as one step each', async () => {
    const cafe = await openCafe();
    await cafe.act({ kind: 'press', mark: { node: node('Oven') } }, picture);
    await cafe.act({ kind: 'walk', mark: { node: node('Oven') }, walk: { derivation: 'upstream' } }, picture);
    // the chart of the library lets go of its two layers in the same moment
    cafe.voice.things({ rawValue: null, encoding: { kind: 'point', field: 'thing' } });
    cafe.voice.lines({ rawValue: null, encoding: { kind: 'point', field: 'line' } });
    await settle();
    const state = await stateOf(cafe), { selections } = state;
    expect(told(state)).toEqual(['Picked Water filter', 'Picked Oven', 'What leads to Oven', 'Let go of everything']);
    expect(selections).toEqual([]);
  });
  it('passes on one thing the chart sends as it is', async () => {
    const cafe = await openCafe();
    cafe.voice.lines({ rawValue: 1, encoding: { kind: 'point', field: 'line' } });
    await settle();
    expect(stepWords((await stateOf(cafe)).commits.at(-1)!)).toBe('Picked Flour → Dry store');
  });
  it('drops nothing when the chart lets go of one layer and picks on the other', async () => {
    const cafe = await openCafe();
    cafe.voice.things({ rawValue: null, encoding: { kind: 'point', field: 'thing' } });
    cafe.voice.lines({ rawValue: 1, encoding: { kind: 'point', field: 'line' } });
    await settle();
    expect(told(await stateOf(cafe))).toEqual(['Picked Water filter', 'Let go of the pick', 'Picked Flour → Dry store']);
  });
});

describe('going inside', () => {
  const press = (cafe: Cafe, field: 'place' | 'department', rawValue: string | null) => cafe.view.emit(inside.nodes, { rawValue, encoding: { kind: 'point', field } });
  const shown = async (cafe: Cafe) => {
    await stateOf(cafe);
    const now = cafe.maps.getState();
    if (now.status !== 'ready') throw new Error(now.status);
    return { path: now.map.path, boxes: now.map.nodes.map(({ key }) => key) };
  };
  const listed = async (cafe: Cafe) => (await cafe.openFaults()).map(({ place }) => place);
  const departments = [...new Set(things.map(({ department }) => department))];
  const openOn = (test: (place: string) => boolean) => faults.filter(({ state, place }) => state === 'open' && test(place)).map(({ place }) => place);
  const homeOf = (place: string) => things.find(({ thing }) => thing === place)!.department;

  it('has a row for each department and each thing, and the things of the other steps stay as they were', () => {
    expect(places.map(({ place }) => place)).toEqual([...departments, ...names]);
    expect(places.filter(({ place, department }) => place === department).map(({ place }) => place)).toEqual(departments);
    expect([things.length, lines.length]).toEqual([23, 30]);
    expect(names.filter((name) => departments.includes(name))).toEqual([]);
  });
  it('sends water through a pipe, to three things, and everything else by hand', () => {
    expect(lines.filter(({ how }) => how === 'pipe').map(({ from, to }) => `${from} > ${to}`)).toEqual(['Water filter > Dough mixer', 'Water filter > Coffee machine', 'Water filter > Tea urn']);
  });
  it('has faults on things of the table, an open one only where something is wrong, and a department as well as its worst thing', () => {
    const worst = ['good', 'warning', 'bad'], of = new Map(places.map((row) => [row.place, row]));
    for (const { place } of faults) expect(names).toContain(place);
    for (const name of names) expect(of.get(name)!.health === 'good', name).toBe(openOn((place) => place === name).length === 0);
    for (const department of departments) {
      expect(worst.indexOf(of.get(department)!.health), department).toBe(Math.max(...things.filter((row) => row.department === department).map(({ thing }) => worst.indexOf(of.get(thing)!.health))));
    }
  });
  it('counts the open faults of each thing, and adds them up in its department', async () => {
    const { places: rows } = await openCafe();
    for (const { place, department, open_faults: n } of rows) {
      expect(n, place).toBe(openOn((name) => (place === department ? homeOf(name) : name) === place).length);
    }
    expect(rows.map(({ open_faults: n }) => n).reduce((a, b) => a + b)).toBe(2 * 6);
  });
  it('opens on the departments, goes in, across and out, and the list of faults follows', async () => {
    const cafe = await openCafe();
    expect((await shown(cafe)).path).toEqual([]);
    expect((await shown(cafe)).boxes.sort()).toEqual([...departments].sort());
    expect(await listed(cafe)).toEqual(openOn(() => true));

    await press(cafe, 'department', 'Coffee bar');
    expect(await shown(cafe)).toEqual({ path: ['Coffee bar'], boxes: expect.arrayContaining(['Bean grinder', 'Milk jugs', 'Tea urn', 'Coffee machine', 'Stores', 'Counter']) });
    expect(await listed(cafe)).toEqual(['Coffee machine', 'Coffee machine']);
    await press(cafe, 'department', 'Stores');
    expect((await shown(cafe)).path).toEqual(['Stores']);
    expect(await listed(cafe)).toEqual(['Water filter', 'Cold room']);
    await press(cafe, 'place', 'Cold room');
    expect((await shown(cafe)).path).toEqual(['Stores']);
    expect(await listed(cafe)).toEqual(['Cold room']);
    await press(cafe, 'place', null);
    expect((await shown(cafe)).path).toEqual([]);
    expect(await listed(cafe)).toHaveLength(6);
    expect(told(await stateOf(cafe))).toEqual(['Picked Water filter', 'Opened Coffee bar', 'Opened Stores', 'Picked Cold room', 'Went to all departments']);
  });
  it('says what was let go of, and not that the department was opened once more', async () => {
    const cafe = await openCafe();
    await press(cafe, 'place', 'Cold room');
    // a step on the lines comes in between, and is no step of the boxes
    await cafe.view.emit(inside.edges, { rawValue: 'pipe', encoding: { kind: 'point', field: 'how' } });
    await press(cafe, 'department', 'Stores');
    expect((await shown(cafe)).path).toEqual(['Stores']);
    // from a thing of one department to another department is a step to that department
    await press(cafe, 'place', 'Flour');
    await press(cafe, 'department', 'Kitchen');
    await press(cafe, 'department', 'Stores');
    expect(told(await stateOf(cafe)).slice(1)).toEqual(['Picked Cold room', 'Picked the lines “By pipe”', 'Let go of Cold room', 'Picked Flour', 'Opened Kitchen', 'Opened Stores']);
  });
  it('shares no pick with the other steps, in either direction', async () => {
    const cafe = await openCafe();
    await cafe.act({ kind: 'walk', mark: { node: names.indexOf('Oven') }, walk: { derivation: 'upstream' } }, planOf(placements.layers.layout, boxOf(732, 1)).picture);
    const before = held((await stateOf(cafe)).selections, views.edges);
    expect(before.walk?.seed).toBe('Oven');
    expect((await shown(cafe)).path).toEqual([]);
    expect(await listed(cafe)).toHaveLength(6);
    await press(cafe, 'department', 'Kitchen');
    await cafe.view.emit(inside.edges, { rawValue: 'pipe', encoding: { kind: 'point', field: 'how' } });
    expect(held((await stateOf(cafe)).selections, views.edges)).toEqual(before);
    expect(await listed(cafe)).toEqual([]);
    // to let go of everything in the steps before leaves the open department and the picked lines alone
    await cafe.act({ kind: 'clear' });
    const { selections } = await stateOf(cafe);
    expect([held(selections, views.nodes), held(selections, views.edges), held(selections, inside.edges)]).toEqual([{ picked: [] }, { picked: [] }, { picked: ['pipe'] }]);
    expect((await shown(cafe)).path).toEqual(['Kitchen']);
  });
});

describe('the words', () => {
  it('say a step and a place of the map to go inside', () => {
    const inner = (viewId: string, field: string, value: unknown) => stepWords({ viewId, kind: 'point', field, value } as never);
    expect(inner(inside.nodes, 'department', 'Bakery')).toBe('Opened Bakery');
    expect(inner(inside.nodes, 'place', 'Oven')).toBe('Picked Oven');
    expect(inner(inside.nodes, 'place', null)).toBe('Went to all departments');
    expect(inner(inside.edges, 'how', 'pipe')).toBe('Picked the lines “By pipe”');
    expect(inner(inside.edges, 'how', null)).toBe('Let go of the kind');
    expect(insideWords(undefined, undefined, undefined)).toBe('All departments.');
    expect(insideWords('Bakery', 'Oven', 'hand')).toBe('Open: Bakery. Picked: Oven. Lines picked: Carried by hand.');
    expect(boxWords({ place: 'Oven', state: 'needs care', open_faults: 1 })).toBe('Oven, needs care, 1 open fault');
    expect([faultWords(0, 'Kitchen'), faultWords(1, 'Oven'), faultWords(6, undefined)]).toEqual(['No open fault: Kitchen', '1 open fault: Oven', '6 open faults']);
  });
  const step = (viewId: string, kind: 'point' | 'match', value: unknown) => stepWords({ viewId, kind, field: 'thing', value } as never);
  it('say what a step did', () => {
    expect(step(views.nodes, 'match', { values: ['Oven'] })).toBe('Picked Oven');
    expect(step(views.nodes, 'match', { values: ['Oven', 'Milk'] })).toBe('Picked 2 things');
    expect(step(views.edges, 'match', { values: [1, 2] })).toBe('Picked 2 lines');
    expect(step(views.nodes, 'point', null)).toBe('Let go of the pick');
    expect(step(views.edges, 'point', null)).toBe('Let go of the lines');
  });
  it('say what a walk found, also when it found one thing or none', () => {
    const walk = (seed: string, derivation: string, ...ids: string[]) => walkWords({ seed, derivation, ids: [seed, ...ids] });
    expect(walk('Oven', 'downstream', 'Bread shelf', 'Cake stand')).toBe('Oven reaches 2 things.');
    expect(walk('Soup pot', 'downstream', 'Lunch tray')).toBe('Soup pot reaches 1 thing.');
    expect(walk('Lunch tray', 'downstream')).toBe('Lunch tray reaches nothing. The supply ends there.');
    expect(walk('Egg pan', 'upstream', 'Prep bench')).toBe('1 thing leads to Egg pan.');
    expect(walk('Oven', 'upstream', 'Milk', 'Flour')).toBe('2 things lead to Oven.');
    expect(walk('Flour', 'upstream')).toBe('Nothing leads to Flour. The supply starts there.');
  });
  it('say what is picked', () => {
    expect(pickWords([], [])).toBe('Nothing is picked.');
    expect(pickWords(['Oven'], [1])).toBe('Picked: Oven, Flour → Dry store.');
    expect(pickWords(['Oven', 'Milk', 'Flour', 'Tea urn', 'Egg pan'], [])).toBe('Picked: Oven, Milk, Flour and 2 more.');
  });
});
