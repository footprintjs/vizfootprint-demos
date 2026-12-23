/** How `data/flights/fetch.mjs` finds the flight before a flight, on rows made by hand, and where it puts an airport. */
import { describe, expect, it } from 'vitest';
import { clocksOf, flightsBefore, timesOf, type Flown } from '../data/flights/before.mjs';
import { placeOf } from '../data/flights/projection.mjs';

/** A flight that left and came in as planned, unless it says otherwise. */
const row = (name: string, from: string, planned: string, to: string, lands: string, takes: number, more: Partial<Flown> = {}) =>
  ({ name, plane: 'N1', from, to, day: 6, planned, lands, takes, left: 0, late: 0 as number | null, flew: true, ...more });
type Row = ReturnType<typeof row>;
/** Flights of another plane that tell the clocks: New York is one hour ahead of Chicago, Denver one behind, Los Angeles two, Honolulu five. */
const known: readonly Row[] = [
  row('clock', 'ORD', '0900', 'JFK', '1200', 120, { plane: 'N9' }), row('clock', 'DEN', '0900', 'ORD', '1230', 150, { plane: 'N9', day: 5 }),
  row('clock', 'JFK', '0800', 'LAX', '1100', 360, { plane: 'N9', day: 4 }), row('clock', 'LAX', '0800', 'HNL', '1050', 350, { plane: 'N9', day: 3 }),
];
/** The name of the flight before each flight of the plane in question. */
function before(...flights: readonly Row[]): Record<string, string | undefined> {
  // the order in the file says nothing
  const all = [...flights].reverse().concat(known), found = flightsBefore(all, clocksOf(all));
  return Object.fromEntries(flights.map((one) => [one.name, found.get(one)?.name]));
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
    expect(flightsBefore(all, clocks).get(all.at(-2)!)?.name).toBe('out');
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
  it('may be one that was sent elsewhere and never came, and then it came in at no time', () => {
    const lost = row('lost', 'ORD', '0900', 'JFK', '1200', 120, { late: null });
    expect(before(lost, row('next', 'JFK', '1700', 'ORD', '1800', 120))).toEqual({ lost: undefined, next: 'lost' });
    expect(timesOf(lost, clocksOf(known)).came).toBeNull();
  });
  it('came in so many minutes after its plan, on the clock of Chicago', () => {
    const { planned, left, came } = timesOf(row('a', 'JFK', '0800', 'LAX', '1100', 360, { left: 25, late: 10 }), clocksOf(known));
    // 08:00 in New York is 07:00 in Chicago
    expect([planned, left - planned, came! - planned]).toEqual([6 * 1440 + 7 * 60, 25, 370]);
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
