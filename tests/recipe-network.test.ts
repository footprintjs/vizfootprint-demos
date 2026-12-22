/** The café network of `web/site/recipes/network`: its data, its three arrangements, its session and its words. */
import { describe, expect, it } from 'vitest';
import { timeTravelOf } from 'vizfootprint/ui/history';
import { placements, type PlacementName } from '../web/site/recipes/network/places';
import { network, planOf } from '../web/site/recipes/network/plan';
import { held, openCafe, views, type Cafe } from '../web/site/recipes/network/session';
import { lines, things } from '../web/site/recipes/network/shop';
import { pickWords, reachedBy, stepWords, walkWords } from '../web/site/recipes/network/words';

const names = things.map(({ thing }) => thing);
const settle = () => new Promise((done) => { setTimeout(done, 0); });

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
  const rooms = { desk: [760, 1], phone: [315, 1], 'large text': [1100, 2] } as const;
  const all = (Object.keys(placements) as PlacementName[]).flatMap((name) => Object.entries(rooms).map(([where, [room, em]]) => [name, where, room, em] as const));

  it.each(all)('%s, %s: every box is whole and apart from the others', (name, _where, room, em) => {
    const { box, picture, width, height } = planOf(placements[name], room, em);
    expect(picture.nodes.map(({ key }) => key)).toEqual(names);
    for (const a of picture.nodes) {
      expect(a.x - box.width / 2).toBeGreaterThan(0);
      expect(a.x + box.width / 2).toBeLessThan(width);
      expect(a.y - box.height / 2).toBeGreaterThan(0);
      expect(a.y + box.height / 2).toBeLessThan(height);
      for (const b of picture.nodes) {
        if (a !== b) expect(Math.max(Math.abs(a.x - b.x) - box.width, Math.abs(a.y - b.y) - box.height), `${a.key}, ${b.key}`).toBeGreaterThan(9 * em);
      }
    }
  });
  it.each(['layers', 'grid', 'clock'] as const)('%s fits a desk, and is a map of its own on a phone', (name) => {
    expect(planOf(placements[name], 760, 1).width).toBeLessThanOrEqual(760);
    expect(planOf(placements[name], 315, 1).box.width).toBeLessThan(planOf(placements[name], 760, 1).box.width);
  });
  it.each([760, 315])('layers: no line runs behind a box, and every line leads down, in a room of %i', (room) => {
    const { picture } = planOf(placements.layers, room, 1);
    expect(picture.counts.edgesBehindNodes).toBe(0);
    const y = new Map(picture.nodes.map((node) => [node.key, node.y]));
    for (const { from, to } of lines) expect(y.get(from)!).toBeLessThan(y.get(to)!);
  });
  // the widths of the room at windows of 360, 1024, 800, 1240, 1366 and 1600 pixels
  it.each([315, 590, 721, 732, 816, 823])('grid and clock: few lines run behind a box in a room of %i', (room) => {
    expect(planOf(placements.grid, room, 1).picture.counts.edgesBehindNodes).toBeLessThan(6);
    expect(planOf(placements.clock, room, 1).picture.counts.edgesBehindNodes).toBeLessThan(3);
  });
  it('grid: a row is one department, and says so', () => {
    const { picture, rowNames } = planOf(placements.grid, 760, 1);
    const rows = new Map<string, Set<number>>();
    things.forEach(({ department }, i) => rows.set(department, (rows.get(department) ?? new Set()).add(Math.round(picture.nodes[i]!.y))));
    expect([...rows.values()].map(({ size }) => size)).toEqual([...rows].map(() => 1));
    expect([...rowNames.values()]).toEqual([...rows.keys()]);
    expect([...rowNames.keys()]).toEqual([...rows.keys()].map((name) => things.find(({ department }) => department === name)!.thing));
  });
  it('clock: a later hour stands lower, and each hour has its name', () => {
    const { picture, rowNames } = planOf(placements.clock, 760, 1);
    things.forEach((a, i) => things.forEach((b, j) => {
      expect(Math.sign(Math.round(picture.nodes[i]!.y - picture.nodes[j]!.y))).toBe(Math.sign(a.ready - b.ready));
    }));
    expect([...rowNames.values()].sort()).toEqual([...new Set(things.map(({ ready }) => `${String(ready).padStart(2, '0')}:00`))].sort());
  });
  it('shows the file that places it', () => {
    for (const { code, place } of Object.values(placements)) expect(code).toContain(`export const ${place.name}`);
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
  const { picture } = planOf(placements.layers, 760, 1);
  const stateOf = async ({ view }: Cafe) => { await view.refresh(); return view.getState(); };
  const node = (name: string) => network.nodes.findIndex(({ key }) => key === name);

  it('opens with one step, by the page', async () => {
    const state = await stateOf(await openCafe());
    expect(state.commits.map(stepWords)).toEqual(['Picked Water filter']);
    expect(timeTravelOf(state).explore.bars.map(({ writer }) => writer)).toEqual(['system']);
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
    const { commits, selections } = await stateOf(cafe);
    expect(commits.map(stepWords)).toEqual(['Picked Water filter', 'Picked Oven', 'What leads to Oven', 'Let go of everything']);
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
    expect((await stateOf(cafe)).commits.map(stepWords)).toEqual(['Picked Water filter', 'Let go of the pick', 'Picked Flour → Dry store']);
  });
});

describe('the words', () => {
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
