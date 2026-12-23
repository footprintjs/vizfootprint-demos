// @vitest-environment jsdom
/** What a person sees on the page `web/site/flights`: its text and its drawings, against the rows of the file as this test counts them itself. */
import { act, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import record from '../data/flights/2026-07-06.json';
import { DayMap } from '../web/site/flights/DayMap';
import { Find } from '../web/site/flights/Find';
import { nameOf } from '../web/site/flights/flights';
import { example, several, unknown } from '../web/site/flights/guide';
import { Page } from '../web/site/flights/Page';
import { HowFar, Meanings } from '../web/site/flights/panels';
import { PlaneDay } from '../web/site/flights/PlaneDay';
import { askedNow, HOURS, openFlights, type Flights } from '../web/site/flights/session';
import { lateWords, number, span } from '../web/site/flights/words';
import { asked, back, keyOf, rows, today, type Row } from './flightRows';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
// nothing has a size here, so each part keeps the width it begins with
vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
const open: (() => void)[] = [];
afterEach(() => { for (const close of open.splice(0)) act(close); });
function drawn(part: ReactElement): HTMLElement {
  const box = document.createElement('div'), root = createRoot(box);
  act(() => root.render(part));
  open.push(() => root.unmount());
  return box;
}
const all = (box: ParentNode, marks: string) => [...box.querySelectorAll(marks)], texts = (box: ParentNode, marks: string) => all(box, marks).map((one) => one.textContent);
const size = (one: Element, name: string): number => Number(one.getAttribute(name));
/** Does something on the page, and then draws a part of it with what is asked by then. */
async function after(does: (page: Flights) => Promise<unknown>, part: (now: { readonly page: Flights; readonly state: ReturnType<Flights['view']['getState']>; readonly asked: ReturnType<typeof askedNow> }) => ReactElement) {
  const page = openFlights();
  await does(page);
  await page.view.refresh();
  const state = page.view.getState(), box = drawn(part({ page, state, asked: askedNow(state) }));
  page.agent.dispose();
  return box;
}
const hour = ({ view }: Flights, part: string) => view.emit(HOURS, { rawValue: part, encoding: { kind: 'point', field: 'part' } });
const PARTS = ['00–04', '04–08', '08–12', '12–16', '16–20', '20–24'], partOf = ({ planned }: Row) => PARTS[Math.floor(Number(planned.slice(0, 2)) / 4)]!;

describe('the text', () => {
  it('counts the flights of the day, and says what each number is', () => {
    const page = openFlights(), box = drawn(<Page page={page} />);
    expect(texts(box, 'header p')).toEqual([
      'United States, Monday, 6 July 2026: 21,225 flights, 348 airports',
      '6,859 flights came in 15 minutes late or more, and the airlines wrote down why. 4,107 of them lost time because their plane came in late. Choose one, and walk back to where its delay began.',
    ]);
    expect([record.planned, record.airports.length, today.length, asked.length]).toEqual([21225, 348, 6859, 4107]);
    page.agent.dispose();
  });
  it('says how many times the record can answer, and draws it', () => {
    const box = drawn(<HowFar />);
    expect(texts(box, 'li')).toEqual(['3,930 on that flight itself', '1,295 on an earlier flight of the same plane', '94 bit by bit, on several flights', '1,540 the record does not say it']);
    expect(all(box, 'li').map((one) => one.className)).toEqual(['known', 'known', 'known', '']);
    [3930, 1295, 94, 1540].forEach((n, i) => expect(parseFloat((all(box, '.bar-of')[i] as HTMLElement).style.width), String(n)).toBeCloseTo((100 * n) / today.length, 1));
  });
  it('explains each colour, and what is not counted', () => {
    const box = drawn(<Meanings />);
    expect(all(box, 'dt').map((one) => [one.querySelector('i')!.className, one.textContent!.trim()])).toEqual([['key handed', 'Came with the plane'], ['key airline', 'Airline'], ['key system', 'Air traffic'], ['key weather', 'Extreme weather'], ['key security', 'Security']]);
    expect(texts(box, 'p').at(-1)).toContain('Of 21,225 flights that day, by 12 airlines, 985 were cancelled and 125 had to land somewhere else. The other counts on this page leave these out.');
    expect([record.cancelled, record.turnedAway]).toEqual([985, 125]);
    // the limits of the rule, as `the tables believe a flight before only where it can be the one` holds them
    expect(texts(box, 'p')[0]).toContain('It believes that flight only if this plane flew all of it, and came in where the next one left, no more than two hours before that one was to leave. And it must have been late by at least as many minutes as the next one lost, or by up to 14 fewer');
  });
});

describe('the list', () => {
  const find = (does: (page: Flights) => Promise<unknown>) => after(does, (now) => <Find {...now} em={1} />);
  const says = ({ from, to, planned, late, handed }: Row, everywhere: boolean) =>
    `${planned.replace(/..$/, ':$&')} ${everywhere ? `${nameOf(from)} ` : ''}→ ${nameOf(to)} ${lateWords(late!)} ${handed === 0 ? 'its own delay' : handed === late ? 'all of it came with the plane' : `${span(handed!)} came with the plane`}`;
  const ofKey = new Map(today.map((row) => [keyOf(row), row]));
  /** The rows of the list, each of them with the words of its own flight. */
  const listed = (box: ParentNode, everywhere: boolean) => all(box, 'ol.late button').map((one) => {
    const row = ofKey.get((one as HTMLElement).dataset.flight!)!;
    expect(one.textContent).toBe(says(row, everywhere));
    return row;
  });
  /** What the bars of the times of day say, and what they should. */
  const bars = (box: ParentNode) => all(box, '#hours [role=button]').map((one) => one.getAttribute('aria-label'));
  const count = (flights: readonly Row[]) => PARTS.map((part) => { const here = flights.filter((row) => partOf(row) === part), came = here.filter(({ handed }) => handed! > 0).length; return `select ${part} (${came ? `${number(came)} of ${number(here.length)}` : here.length} flight${here.length === 1 ? '' : 's'}${came ? ' highlighted' : ''})`; });

  it('begins with the longest delays of the day', async () => {
    const box = await find(async () => undefined), flights = listed(box, true);
    expect(texts(box, 'h3')).toEqual(['6,859 late flights. The 50 with the longest delays:']);
    expect(flights.map(({ late }) => late)).toEqual(today.map(({ late }) => late!).sort((a, b) => b - a).slice(0, 50));
    expect(bars(box)).toEqual(count(today));
  });
  it('has the flights of an airport and of a time of day, in the order they were planned', async () => {
    const here = today.filter(({ from }) => from === 'SAN'), noon = here.filter((row) => partOf(row) === '12–16');
    for (const [does, flights, head] of [
      [(page: Flights) => page.pick('SAN'), here, '115 late flights from San Diego'],
      [async (page: Flights) => { await page.pick('SAN'); await hour(page, '12–16'); }, noon, '30 late flights from San Diego between 12:00 and 16:00'],
    ] as const) {
      const box = await find(does), rows = listed(box, false), times = rows.map(({ planned }) => planned);
      expect(texts(box, 'h3')).toEqual([head]);
      expect(new Set(rows)).toEqual(new Set(flights));
      expect(rows.length).toBe(flights.length);
      expect(times).toEqual([...times].sort());
      // the bars keep all flights of the airport, so another time of day can be picked
      expect(bars(box)).toEqual(count(here));
    }
  });
  it('says which part of a bar is which', async () => {
    const box = await find((page) => page.pick('SAN'));
    expect(box.innerHTML).toContain('<p><i class="key full"></i> the plane came in late, <i class="key pale"></i> only its own delay</p>');
  });
});

describe('the day of a plane', () => {
  const day = (key: string, room = 494, way: 'upstream' | 'downstream' = 'upstream') => after((page) => page.ask(key, way), ({ page, asked }) => <PlaneDay page={page} walk={asked.walk!} room={room} em={1} />);
  const row = (key: string) => rows.find((one) => keyOf(one) === key)!;

  it('is written out flight by flight', async () => {
    const box = await day(example.flight);
    expect(all(box, '.day .flight').map((one) => texts(one, 'text').join(' | '))).toEqual([
      '1 | 05:40 Nashville → Washington (DCA) | 56 min late | most of it began here: ■ airline 48 min, ■ air traffic 8 min',
      '2 | 09:05 Washington (DCA) → Dallas | 72 min late | new: ■ airline 15 min',
      '3 | 11:50 Dallas → San Diego | 79 min late | new: ■ airline 7 min',
      '4 | 13:30 San Diego → St. Louis | 95 min late | new: ■ air traffic 8 min, ■ airline 6 min',
    ]);
    expect(texts(box, '.flown text')).toEqual(['57 min came with the plane', '72 min came with the plane', '81 min came with the plane']);
    expect(all(box, '.day .flight').map((one) => one.getAttribute('class'))).toEqual(['flight reached origin', 'flight reached', 'flight reached', 'flight chosen']);
    expect(texts(box, '.stops')).toEqual([]);
  });
  it('sets the flights apart that are not part of the answer, and names a beginning only when that is asked', async () => {
    const looks = async (way: 'upstream' | 'downstream') => { const box = await day('DCA 09:05 N8910Q', 494, way); return ['.day .flight', '.day .flown'].map((marks) => all(box, marks).map((one) => one.getAttribute('class')!.replace(/^(flight|flown) /, ''))); };
    expect(await looks('upstream')).toEqual([['reached origin', 'chosen', 'faded', 'faded'], ['reached', 'faded', 'faded']]);
    expect(await looks('downstream')).toEqual([['faded', 'chosen', 'reached', 'reached'], ['faded', 'reached', 'reached']]);
    for (const { flight } of [several, unknown]) expect(all(await day(flight), '.origin'), flight).toEqual([]);
  });
  it('says at the top where the record stops', async () => {
    expect(texts(await day(unknown.flight), '.stops')).toEqual(['The record stops here: the flight before ended at another airport']);
    expect(texts(await day(several.flight), '.stops')).toEqual(['The record stops here: no reason is kept under 15 minutes']);
    expect(texts(await day('PHX 17:08 N604AW'), '.stops')).toEqual(['The record stops here: the record shows no flight by this plane in the 5 h 11 min before']);
  });
  it('draws each minute equally long, with the look of its reason', async () => {
    // one with every kind of bar among them: no reason kept, one that had to land somewhere else first, all four reasons, and one flight alone
    const days = [example.flight, several.flight, unknown.flight, 'JFK 06:59 N330TJ', 'SJU 01:00 N17420', 'CLE 00:40 N660FR', ...asked.filter(({ fresh }) => fresh.some(([reason]) => reason === 'security')).slice(0, 4).map(keyOf)], seen = new Set<string>();
    for (const key of days) for (const room of [494, 334]) {
      const box = await day(key, room), flights = all(box, '.day .flight'), chain = flights.map((one) => row(one.parentElement!.parentElement!.getAttribute('data-node')!));
      // the walk back is all there, as this test walks it
      expect(chain.slice(0, chain.indexOf(row(key)) + 1)).toEqual(back(row(key)).way);
      const from = size(flights[0]!.querySelector('rect:not(.tile)')!, 'x'), end = room / 2 - 0.8 * 13, minute = (end - from) / Math.max(30, ...chain.map(({ late }) => late!));
      flights.forEach((one, i) => {
        const { late, handed, fresh } = chain[i]!, parts: readonly (readonly [string, number])[] = handed === null ? [['unknown', late!]] : [...(handed ? [['handed', handed] as const] : []), ...fresh];
        let at = from;
        const should = parts.map(([look, minutes]) => { seen.add(look); const x = at; at += minutes * minute; return [look, expect.closeTo(x, 4), expect.closeTo(Math.max(0, minutes * minute - 1), 4)]; });
        expect(all(one, 'rect:not(.tile)').map((bar) => [bar.getAttribute('class'), size(bar, 'x'), size(bar, 'width')]), `${key} at ${room}, row ${i + 1}`).toEqual(should);
        for (const bar of all(one, '.handed')) expect(bar.getAttribute('fill')).toBe('url(#handed)');
        if (i) expect(texts(box, '.flown text').join(' ')).toContain(`${span(handed!)} came with the plane`);
      });
      expect(texts(box, '.flown').length).toBe(chain.length - 1);
    }
    expect([...seen].sort()).toEqual(['airline', 'handed', 'security', 'system', 'unknown', 'weather']);
  });
});

describe('the map', () => {
  const ROOM = 740;
  const map = (does: (page: Flights) => Promise<unknown>) => after(does, (now) => <DayMap {...now} room={ROOM} em={1} />);
  const placeOf = (one: Element) => { const [, x, y] = /translate\((\S+?)[ ,](\S+?)\)/.exec(one.getAttribute('transform')!)!; return { x: Number(x), y: Number(y) }; };
  /** Each dot of the map, by the code of its airport. */
  const dots = (box: ParentNode) => new Map(all(box, '[data-node]').map((one) => [one.getAttribute('data-node')!, { ...placeOf(one), r: size(one.querySelector('.dot')!, 'r'), look: one.querySelector('.dot')!.getAttribute('class')! }]));
  const many = (flights: readonly Row[], code: string) => flights.filter(({ from }) => from === code).length;

  it('has a dot for each airport, as large as its late flights at the time of day that is picked', async () => {
    const noon = today.filter((row) => partOf(row) === '12–16'), whole = dots(await map(async () => undefined)), part = dots(await map((page) => hour(page, '12–16')));
    const largest = whole.get('DFW')!, each = largest.r ** 2 / many(today, 'DFW');
    expect(largest.r).toBe(Math.max(...[...whole.values()].map(({ r }) => r)));
    for (const [of, flights] of [[whole, today], [part, noon]] as const) {
      expect([...of.keys()]).toEqual(record.airports.map(([code]) => code));
      for (const [code, { r }] of of) expect(r, code).toBeCloseTo(Math.max(1.4, Math.sqrt(each * many(flights, code))), 6);
    }
  });
  it('puts each dot on the land where its airport is, and its name beside it', async () => {
    const box = await map(async () => undefined), at = dots(box), land = box.querySelector('.land g')!, moved = placeOf(land), scale = Number(/scale\((\S+)\)/.exec(land.getAttribute('transform')!)![1]);
    // the chart begins 16 pixels to the left of its first dot, and 16 above it
    expect(box.querySelector('.vzf-net-picture')!.getAttribute('viewBox')).toMatch(/^-16 -16 /);
    const off = record.airports.map(([code, , x, y]) => { const dot = at.get(code as string)!; return Math.hypot(dot.x + 16 - moved.x - scale * (x as number), dot.y + 16 - moved.y - scale * (y as number)); }).sort((a, b) => a - b);
    // most of them stand exactly there, and those that would cover each other stand side by side
    expect(off[Math.floor(off.length / 2)]).toBeLessThan(0.01);
    expect(Math.round(off.at(-1)!)).toBe(18);
    // the frame of the land is the frame of the dots
    for (const name of ['width', 'height']) expect(size(box.querySelector('.over')!, name)).toBe(size(box.querySelector('.land')!, name));

    const names = all(box, '.over > g > text');
    expect(names.length).toBeGreaterThan(9);
    for (const one of names) {
      const { x, y, r } = [...at].find(([code]) => nameOf(code) === one.textContent)![1];
      expect(Math.hypot(size(one, 'x') - x, size(one, 'y') - y), one.textContent!).toBeLessThan(r + 16);
    }
  });
  it('draws a line to each airport the late flights of the picked one flew to, and to no other', async () => {
    const noon = (page: Flights) => hour(page, '12–16');
    for (const [does, flights, some] of [[async () => undefined, today, 43], [noon, today.filter((row) => partOf(row) === '12–16'), 20]] as const) {
      const box = await map(async (page) => { await page.pick('SAN'); await does(page); }), at = dots(box), others = [...new Set(flights.filter(({ from }) => from === 'SAN').map(({ to }) => to))].sort();
      const ends = all(box, '.way.lit').map((one) => /^M(\S+),(\S+)L(\S+),(\S+)$/.exec(one.getAttribute('d')!)!.slice(1).map(Number)), San = at.get('SAN')!;
      // each line begins or ends where the dot of San Diego does. With a time of day the dot is smaller, and the lines stay
      for (const [x1, y1, x2, y2] of ends) expect(Math.min(Math.hypot(x1! - San.x, y1! - San.y), Math.hypot(x2! - San.x, y2! - San.y))).toBeLessThan(9);
      expect([ends.length, others.length]).toEqual([some, some]);
      expect([...at].filter(([, { look }]) => look === 'dot').map(([code]) => code).sort()).toEqual(others);
      expect([...at].filter(([, { look }]) => look === 'dot lit').map(([code]) => code)).toEqual(['SAN']);
    }
  });
  it('draws the way of the plane from dot to dot, and the part that is not of the answer apart', async () => {
    const box = await map((page) => page.ask('DCA 09:05 N8910Q')), at = dots(box), legs = all(box, '.leg');
    const ends = legs.map((one) => { const [, x1, y1, x2, y2] = /^M(\S+) (\S+)Q\S+ \S+ (\S+) (\S+)$/.exec(one.getAttribute('d')!)!.map(Number); return [[x1!, y1!], [x2!, y2!]].map(([x, y]) => [...at].find(([, dot]) => Math.hypot(dot.x - x!, dot.y - y!) < 0.05)?.[0]).join(); });
    expect(ends).toEqual(['BNA,DCA', 'DCA,DAL', 'DAL,SAN', 'SAN,STL']);
    expect(legs.map((one) => one.getAttribute('class'))).toEqual(['leg', 'leg', 'leg other', 'leg other']);
    expect(all(box, '.nth').map((one) => [one.textContent, one.getAttribute('class')])).toEqual([['1', 'nth'], ['2', 'nth'], ['3', 'nth other'], ['4', 'nth other']]);
    expect(texts(box, '.over > g > text').sort()).toEqual(['Dallas', 'Nashville', 'San Diego', 'St. Louis', 'Washington (DCA)']);
  });
});
