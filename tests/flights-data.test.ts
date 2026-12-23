/** How the table of a day is made from the rows of the bureau, on small days made by hand, and where it puts an airport. */
import { describe, expect, it } from 'vitest';
import { clocksOf, flightsBefore, timesOf, type Flown } from '../data/flights/before.mjs';
import { dayOf, flightOf } from '../data/flights/day.mjs';
import { placeOf } from '../data/flights/projection.mjs';

/** A flight that left and came in as planned, with one plane, unless it says otherwise. */
const row = (name: string, from: string, planned: string, to: string, lands: string, takes: number, { plane = 'N1', brought = plane, ...more }: Partial<Flown> = {}) =>
  ({ name, plane, brought, from, to, day: 6, planned, lands, takes, left: 0, late: 0 as number | null, flew: true, ...more });
type Row = ReturnType<typeof row>;
/** Flights of another plane that tell the clocks: New York is one hour ahead of Chicago, Denver one behind, Los Angeles two, Honolulu five. */
const known: readonly Row[] = [
  row('clock', 'ORD', '0900', 'JFK', '1200', 120, { plane: 'N9' }), row('clock', 'DEN', '0900', 'ORD', '1230', 150, { plane: 'N9', day: 5 }),
  row('clock', 'JFK', '0800', 'LAX', '1100', 360, { plane: 'N9', day: 4 }), row('clock', 'LAX', '0800', 'HNL', '1050', 350, { plane: 'N9', day: 3 }),
];
/** The name of the flight before each of these. */
function before(...flights: readonly Row[]): Record<string, string | undefined> {
  // the order in the file says nothing
  const all = [...flights].reverse().concat(known), found = flightsBefore(all, clocksOf(all));
  return Object.fromEntries(flights.map((one) => { const earlier = found.get(one); return [one.name, earlier && 'part' in earlier ? `part of ${earlier.part.name}` : earlier?.name]; }));
}

describe('the clocks', () => {
  it('come from the plan: two times of day and the minutes between them', () => {
    expect(Object.fromEntries(clocksOf(known))).toEqual({ ORD: 0, JFK: 60, DEN: -60, LAX: -120, HNL: -300 });
  });
  it('put Guam and Saipan a day ahead, not some hours behind', () => {
    // Honolulu 14:25 on one day is Guam 10:25 on the next, and the flight takes 7 h 55 min
    const all = [...known, row('out', 'HNL', '1425', 'GUM', '1820', 475), row('on', 'GUM', '2000', 'SPN', '2045', 45, { day: 7 }), row('back', 'GUM', '0705', 'HNL', '1810', 425, { day: 8 })];
    const clocks = clocksOf(all), at = (name: string) => timesOf(all.find((one) => one.name === name)!, clocks);
    expect([clocks.get('GUM'), clocks.get('SPN')]).toEqual([900, 900]);
    expect(at('on').planned - at('out').came!).toBe(100);
    expect(flightsBefore(all, clocks).get(all.at(-2)!)).toMatchObject({ name: 'out' });
  });
  it('believe most of the flights where one has a slip', () => {
    const slip = row('slip', 'ORD', '0900', 'JFK', '1100', 120, { plane: 'N8' });
    expect(clocksOf([slip, ...known, { ...known[0]!, day: 2 }]).get('JFK')).toBe(60);
  });
});

describe('the flight before', () => {
  it('is the last one of the same plane', () => {
    expect(before(row('a', 'ORD', '0900', 'JFK', '1200', 120), row('b', 'JFK', '1300', 'ORD', '1400', 120), row('c', 'ORD', '1500', 'DEN', '1630', 150))).toEqual({ a: undefined, b: 'a', c: 'b' });
    expect(before(row('a', 'ORD', '0900', 'JFK', '1200', 120), row('b', 'JFK', '1300', 'ORD', '1400', 120, { plane: 'N2' }))).toEqual({ a: undefined, b: undefined });
  });
  it('goes by the time the plane really left, not by the plan', () => {
    // the 09:00 to New York left at 20:00, when the plane was back from Denver
    expect(before(row('nine', 'ORD', '0900', 'JFK', '1200', 120, { left: 660, late: 650 }), row('one', 'ORD', '1300', 'DEN', '1430', 150), row('three', 'DEN', '1500', 'ORD', '1830', 150))).toEqual({ one: undefined, three: 'one', nine: 'three' });
  });
  it('knows what time it is where', () => {
    // 11:30 in Los Angeles is later than 13:00 in New York
    expect(before(row('east', 'JFK', '1300', 'ORD', '1400', 120), row('west', 'LAX', '1130', 'ORD', '1730', 240))).toEqual({ east: undefined, west: 'east' });
  });
  it('may be of the day before, also when the plan and the plane are on two sides of midnight', () => {
    expect(before(row('evening', 'DEN', '2350', 'ORD', '0320', 150, { day: 5, left: 30, late: 25 }), row('morning', 'ORD', '0700', 'JFK', '1000', 120))).toEqual({ evening: undefined, morning: 'evening' });
    // planned for the evening of the day before, and flown at 10:40, when the plane had come from Denver
    expect(before(row('late', 'ORD', '2300', 'JFK', '0200', 120, { day: 5, left: 700, late: 690 }), row('early', 'DEN', '0500', 'ORD', '0830', 150))).toEqual({ early: undefined, late: 'early' });
  });
  it('is never a cancelled one, and has nothing to say to a cancelled one', () => {
    expect(before(row('a', 'ORD', '0900', 'JFK', '1200', 120), row('gone', 'JFK', '1300', 'ORD', '1400', 120, { flew: false }), row('c', 'JFK', '1500', 'ORD', '1600', 120))).toEqual({ a: undefined, gone: undefined, c: 'a' });
  });
  it('was flown only in part when it had to land somewhere else and never came', () => {
    const lost = row('lost', 'ORD', '0900', 'JFK', '1200', 120, { late: null, brought: null });
    expect(before(lost, row('next', 'DEN', '1700', 'ORD', '2030', 150), row('last', 'ORD', '2100', 'JFK', '0000', 120))).toEqual({ lost: undefined, next: 'part of lost', last: 'next' });
    expect(timesOf(lost, clocksOf(known)).came).toBeNull();
  });
  it('was flown only in part by both planes when it went on with another one', () => {
    // N1 left with it at 09:00, and N2 came in with it at 17:00. In between N2 had come from Denver, where it left at 11:00
    const flights = [row('shared', 'ORD', '0900', 'JFK', '1200', 120, { late: 300, brought: 'N2' }), row('first', 'DEN', '1500', 'ORD', '1830', 150), row('second', 'JFK', '1800', 'ORD', '1900', 120, { plane: 'N2' }), row('between', 'DEN', '1100', 'ORD', '1430', 150, { plane: 'N2' })];
    expect(before(...flights)).toEqual({ shared: undefined, first: 'part of shared', between: undefined, second: 'part of shared' });
    // and one that the same plane brought to its end is a flight before like all others
    expect(before(row('whole', 'ORD', '0900', 'JFK', '1200', 120, { late: 300 }), row('next', 'JFK', '1800', 'ORD', '1900', 120))).toEqual({ whole: undefined, next: 'whole' });
  });
  it('came in so many minutes after its plan, on the clock of Chicago', () => {
    const { planned, left, came } = timesOf(row('a', 'JFK', '0800', 'LAX', '1100', 360, { left: 25, late: 10 }), clocksOf(known));
    // 08:00 in New York is 07:00 in Chicago
    expect([planned, left - planned, came! - planned]).toEqual([6 * 1440 + 7 * 60, 25, 370]);
  });
});

/** A row of the bureau by the names of its columns: all of it is text, and empty where there is nothing to say. */
const cells = (more: Readonly<Record<string, string>>) => (column: string): string => {
  const all: Readonly<Record<string, string>> = {
    FlightDate: '2026-07-06', Reporting_Airline: 'AA', Tail_Number: 'N1', Origin: 'ORD', Dest: 'JFK', CRSDepTime: '0900', CRSArrTime: '1200', CRSElapsedTime: '120.00', DepDelay: '-3.00', ArrDelay: '-8.00', Cancelled: '0.00', Diverted: '0.00',
    CarrierDelay: '', WeatherDelay: '', NASDelay: '', SecurityDelay: '', LateAircraftDelay: '', DivArrDelay: '', Div1TailNum: '', Div2TailNum: '', Div3TailNum: '', Div4TailNum: '', Div5TailNum: '', ...more,
  };
  if (all[column] === undefined) throw new Error(`the bureau has no column ${column}`);
  return all[column];
};
const why = (CarrierDelay: number, WeatherDelay: number, NASDelay: number, SecurityDelay: number, LateAircraftDelay: number) => Object.fromEntries(Object.entries({ CarrierDelay, WeatherDelay, NASDelay, SecurityDelay, LateAircraftDelay }).map(([name, n]) => [name, `${n}.00`]));

describe('a row of the bureau', () => {
  it('is a flight, with its minutes by reason', () => {
    expect(flightOf(cells({ DepDelay: '137.00', ArrDelay: '160.00', ...why(1, 2, 20, 0, 137) })))
      .toEqual({ plane: 'N1', brought: 'N1', airline: 'AA', from: 'ORD', to: 'JFK', day: 6, planned: '0900', lands: '1200', takes: 120, left: 137, late: 160, flew: true, turnedAway: false, why: [1, 2, 20, 0, 137] });
    expect(flightOf(cells({}))).toMatchObject({ late: -8, why: null });
    expect(flightOf(cells({ DepDelay: '', ArrDelay: '', Cancelled: '1.00' }))).toMatchObject({ late: null, flew: false, turnedAway: false, why: null });
  });
  it('has its delay in another column when it had to land somewhere else, and names each plane that took it on from there', () => {
    for (const [more, late, brought] of [
      [{ DivArrDelay: '177.00', Div1TailNum: 'N1' }, 177, 'N1'], [{ DivArrDelay: '356.00', Div1TailNum: 'N2' }, 356, 'N2'], [{ DivArrDelay: '410.00', Div1TailNum: 'N2', Div2TailNum: 'N3' }, 410, 'N3'],
      // it stayed there, or it went up again and still never came
      [{}, null, null], [{ Div1TailNum: 'N1' }, null, null],
    ] as const) expect(flightOf(cells({ Diverted: '1.00', ArrDelay: '', ...more })), JSON.stringify(more)).toMatchObject({ plane: 'N1', late, brought, flew: true, turnedAway: true, why: null });
  });
});

describe('the table of a day', () => {
  const fly = (plane: string, from: string, planned: string, to: string, lands: string, takes: number, more: Readonly<Record<string, string>> = {}) =>
    flightOf(cells({ Tail_Number: plane, Origin: from, CRSDepTime: planned, Dest: to, CRSArrTime: lands, CRSElapsedTime: `${takes}.00`, ...more }));
  const on = (day: number) => ({ FlightDate: `2026-07-0${day}` }), late = (minutes: number, ...reasons: Parameters<typeof why>) => ({ DepDelay: `${minutes}.00`, ArrDelay: `${minutes}.00`, ...why(...reasons) }), away = { Diverted: '1.00', ArrDelay: '' };
  /** Flights of two other airlines, that tell the clocks and are on time. */
  const clocks = [fly('N9', 'DEN', '0900', 'ORD', '1230', 150, { ...on(5), Reporting_Airline: 'DL' }), fly('N9', 'ORD', '1300', 'JFK', '1600', 120, { Reporting_Airline: 'UA' })];
  const table = (...flights: readonly ReturnType<typeof fly>[]) => dayOf([...flights, ...clocks], 6);

  it('counts all flights of the day, and those of each airport that went straight to where they should', () => {
    const { flights, ...counts } = table(
      fly('N1', 'ORD', '0900', 'JFK', '1200', 120), fly('N2', 'ORD', '1000', 'JFK', '1300', 120, { ...away, DivArrDelay: '200.00', Div1TailNum: 'N2' }), fly('N3', 'ORD', '1100', 'JFK', '1400', 120, away),
      fly('N4', 'JFK', '1100', 'ORD', '1200', 120, { Cancelled: '1.00', DepDelay: '', ArrDelay: '' }), fly('N5', 'JFK', '1100', 'ORD', '1200', 120, on(7)),
    );
    expect(counts).toEqual({ planned: 5, cancelled: 1, turnedAway: 2, airlines: 2, airports: [{ airport: 'JFK', flew: 0 }, { airport: 'ORD', flew: 2 }] });
    expect(flights).toEqual([]);
  });
  it('has each flight that came in 15 minutes late or more, in the order they were to leave', () => {
    const { flights } = table(
      fly('N1', 'ORD', '1000', 'JFK', '1300', 120, late(15, 15, 0, 0, 0, 0)), fly('N2', 'JFK', '1030', 'ORD', '1130', 120, late(40, 0, 0, 40, 0, 0)), fly('N3', 'ORD', '0800', 'JFK', '1100', 120, { DepDelay: '14.00', ArrDelay: '14.00' }),
      fly('N4', 'ORD', '0700', 'JFK', '1000', 120, { ...late(50, 50, 0, 0, 0, 0), ...on(5) }), fly('N5', 'ORD', '0700', 'JFK', '1000', 120, { ...away, DivArrDelay: '200.00', Div1TailNum: 'N5' }),
    );
    // 10:30 in New York is 09:30 in Chicago
    expect(flights).toEqual([['N2', 'JFK', 'ORD', 0, '1030', 40, [0, 0, 40, 0, 0], null, null], ['N1', 'ORD', 'JFK', 0, '1000', 15, [15, 0, 0, 0, 0], null, null]]);
    // two that were to leave in the same minute stand in the order of their planes, whatever the bureau's file has first
    const twin = (plane: string) => fly(plane, 'ORD', '1000', 'JFK', '1300', 120, late(15, 15, 0, 0, 0, 0));
    for (const order of [['N1', 'N2', 'N3'], ['N3', 'N2', 'N1']]) expect(table(...order.map(twin)).flights.map(([plane]) => plane)).toEqual(['N1', 'N2', 'N3']);
  });
  it('follows a plane back as long as it came in late, also into the day before', () => {
    const { flights, airports } = table(
      fly('N1', 'JFK', '0700', 'ORD', '0800', 120, late(30, 0, 0, 0, 0, 30)), fly('N1', 'ORD', '2000', 'JFK', '2300', 120, { ...late(90, 10, 0, 0, 0, 80), ...on(5) }),
      fly('N1', 'DEN', '1500', 'ORD', '1830', 150, { ...late(70, 0, 70, 0, 0, 0), ...on(5) }), fly('N1', 'ORD', '1200', 'DEN', '1330', 150, { ...late(20, 20, 0, 0, 0, 0), ...on(5) }),
    );
    // the 15:00 from Denver came in at 19:40, and the 20:00 at half past midnight. The one before that is not needed
    expect(flights).toEqual([['N1', 'DEN', 'ORD', -1, '1500', 70, [0, 70, 0, 0, 0], null, null], ['N1', 'ORD', 'JFK', -1, '2000', 90, [10, 0, 0, 0, 80], 0, 20], ['N1', 'JFK', 'ORD', 0, '0700', 30, [0, 0, 0, 0, 30], 1, 390]]);
    // an airport of a day before has its place on the map too, and no flight of this day
    expect(airports).toEqual([{ airport: 'DEN', flew: 0 }, { airport: 'JFK', flew: 1 }, { airport: 'ORD', flew: 1 }]);
  });
  it('finds one of the next day before a flight that left a day late', () => {
    // it was to leave at 22:00, and left at 13:00 on the day after. Its plane had come in from Denver at 09:25
    const { flights } = table(fly('N1', 'ORD', '2200', 'JFK', '0100', 120, late(900, 0, 0, 0, 0, 900)), fly('N1', 'DEN', '0600', 'ORD', '0930', 150, { ...on(7), ArrDelay: '-5.00' }), fly('N1', 'JFK', '1200', 'ORD', '1300', 120));
    expect(flights).toEqual([['N1', 'ORD', 'JFK', 0, '2200', 900, [0, 0, 0, 0, 900], 1, -685], ['N1', 'DEN', 'ORD', 1, '0600', -5, null, null, null]]);
  });
  it('says so when the plane flew only a part of the one before, or none', () => {
    const { flights } = table(
      // N2 took it on from where it had to land, and came in with it at 14:00
      fly('N1', 'JFK', '0800', 'ORD', '0900', 120, { ...away, DivArrDelay: '300.00', Div1TailNum: 'N2' }), fly('N1', 'DEN', '1500', 'ORD', '1830', 150, late(25, 0, 0, 0, 0, 25)), fly('N2', 'ORD', '1430', 'JFK', '1730', 120, late(35, 0, 0, 0, 0, 35)),
      // this one never came, and this plane has no flight before
      fly('N3', 'JFK', '0800', 'ORD', '0900', 120, away), fly('N3', 'DEN', '1600', 'ORD', '1930', 150, late(45, 0, 0, 0, 0, 45)), fly('N4', 'DEN', '1700', 'ORD', '2030', 150, late(55, 0, 0, 0, 0, 55)),
      // and this one never came either, two days before
      fly('N5', 'JFK', '0800', 'ORD', '0900', 120, { ...away, ...on(4) }), fly('N5', 'DEN', '1800', 'ORD', '2130', 150, late(65, 0, 0, 0, 0, 65)),
    );
    expect(flights.map(([plane, , , , planned, , , ...led]) => [plane, planned, ...led])).toEqual([['N2', '1430', { part: 0 }, null], ['N1', '1500', { part: 0 }, null], ['N3', '1600', { part: 0 }, null], ['N4', '1700', 'none', null], ['N5', '1800', { part: -2 }, null]]);
  });
  it('keeps the delay of one before that had to land somewhere else, and says that it has no reason', () => {
    const { flights } = table(fly('N1', 'JFK', '0700', 'ORD', '0800', 120, { ...away, DivArrDelay: '200.00', Div1TailNum: 'N1' }), fly('N1', 'ORD', '1000', 'JFK', '1300', 120, late(90, 0, 0, 0, 0, 90)));
    // it came in at 11:20, and the next one was to leave at 10:00
    expect(flights).toEqual([['N1', 'JFK', 'ORD', 0, '0700', 200, 'turned away', null, null], ['N1', 'ORD', 'JFK', 0, '1000', 90, [0, 0, 0, 0, 90], 0, -80]]);
  });
});

describe('the place of an airport', () => {
  it('is on the country, or on one of the small maps', () => {
    const inside = ([x, y]: readonly [number, number]) => x > 0 && x < 975 && y > 0 && y < 610;
    for (const [airport, lon, lat] of [['DEN', -104.67, 39.86], ['ANC', -149.99, 61.17], ['HNL', -157.92, 21.32], ['SJU', -66, 18.44], ['GUM', 144.8, 13.48]] as const) expect(inside(placeOf(airport, [lon, lat])), airport).toBe(true);
  });
  it('is an error when nobody knows it, so that no airport vanishes from the page', () => {
    expect(() => placeOf('XXX', undefined)).toThrow('XXX has no place on the map');
    expect(() => placeOf('LHR', [-0.45, 51.47])).toThrow('LHR has no place on the map');
  });
});
