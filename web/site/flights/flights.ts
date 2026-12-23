/** One bad day, as tables: the late flights, the flights of the same planes before them, and the airports. */
import record from '../../../data/flights/2026-07-06.json';
import type { FlightRow } from '../../../data/flights/day.mjs';

/** Why a flight can be late, beside a plane that came in late. These minutes are new ones. */
export const reasons = ['airline', 'weather', 'system', 'security'] as const;
export type Reason = (typeof reasons)[number];

export type Flight = {
  /** The key: where from, when, and with which plane. No plane leaves twice in one minute. */
  readonly flight: string;
  readonly plane: string;
  readonly from: string;
  readonly to: string;
  /** Empty on the day of this page. A flight of another day that came before a late one has the name of its day, like `Sunday`. */
  readonly weekday: string;
  /** The part of the day it was planned to leave in, as `16–20`. All times are those of the airport it leaves from. */
  readonly part: string;
  readonly planned: string;
  /** Minutes after the plan at the other end. */
  readonly late: number;
  /** It had to land somewhere else first: at another airport, or where it had left. No reason is kept for such a flight. */
  readonly turnedAway: boolean;
  /** Minutes it was late because its plane came in late. Null when no reason is kept. */
  readonly handed: number | null;
} & Readonly<Record<Reason, number | null>>;
export type Airport = {
  readonly airport: string;
  readonly name: string;
  /** How many flights left here on that day and went straight to where they should, and how many of them came in late. */
  readonly flew: number;
  readonly late: number;
};
/** Two flights of one plane, the second one late because of the first. */
export type Handover = { readonly handover: string; readonly before: string; readonly after: string };

const raw = record.flights as unknown as readonly FlightRow[];
const two = (n: number): string => String(n).padStart(2, '0');
/** The day in parts of four hours. */
const HOURS = 4;
export const parts = Array.from({ length: 24 / HOURS }, (_, i) => `${two(HOURS * i)}–${two(HOURS * i + HOURS)}`);

const midnight = Date.parse(record.day), DAY = 24 * 60 * 60 * 1000;
/** Another day than the one of this page, by its name or its date. Empty for this one. */
const otherDay = (day: number, as: Intl.DateTimeFormatOptions): string => (day ? new Date(midnight + day * DAY).toLocaleDateString('en-GB', { ...as, timeZone: 'UTC' }) : '');

/** Every flight of the file. */
const all: readonly Flight[] = raw.map(([plane, from, to, day, at, late, why]) => {
  const planned = `${at.slice(0, 2)}:${at.slice(2)}`, weekday = otherDay(day, { weekday: 'long' }), [airline = null, weather = null, system = null, security = null, handed = null] = typeof why === 'string' || why === null ? [] : why;
  return { flight: [from, weekday, planned, plane].filter(Boolean).join(' '), plane, from, to, weekday, part: parts[Math.floor(Number(at.slice(0, 2)) / HOURS)]!, planned, late, turnedAway: why === 'turned away', airline, weather, system, security, handed };
});
/** All rows of the page: the late flights, and the ones before them that were late too, some of them by a few minutes. */
export const flights = all.filter(({ late }) => late > 0);
/** The rows a person can ask about: 15 minutes late or more, on that day, with the reasons. */
export const lateOnes = flights.filter(({ weekday, late, turnedAway }) => !weekday && late >= 15 && !turnedAway);
/** Those that lost time because their plane came in late. */
export const handedOn = lateOnes.filter(({ handed }) => handed! > 0);

/**
 * Why a walk back does not go on to the flight before. There is `none` in the record of the month. Or this plane flew
 * only a `part` of it, because it had to land somewhere else: that may well be what this one waited for, but no reason is
 * kept for it. Or it cannot be the one: it ended `elsewhere`, or came in `long before`. Or it was `on time`, or `too
 * little` late, and it cannot hand on what it did not have.
 */
export type Gap = 'none' | 'part' | 'elsewhere' | 'long before' | 'on time' | 'too little';
/**
 * A plane that came in more than two hours before the plan was there in time. If the next flight had to wait for it
 * after all, it most likely flew something in between that the record does not hold, like a flight to another country.
 * The limit stands where the record has a gap: of the pairs that fit otherwise, none is between 105 and 162 minutes.
 */
const LONG = 120;
/** The airlines count these minutes in ways of their own, so a few more may go on. The record itself asks no question under 15. */
const NEAR = 15;
function gapBetween({ from, handed }: Flight, before: Flight, stood: number): Gap | undefined {
  if (before.to !== from) return 'elsewhere';
  if (stood > LONG) return 'long before';
  if (before.late <= 0) return 'on time';
  return handed! - before.late >= NEAR ? 'too little' : undefined;
}

export const handovers: readonly Handover[] = [];
/** Where a walk back stops though the plane came in late: how late the flight before was, and how long before the plan it came in. Of one that was flown only in part, the date like `5 July`, if it was planned for another day. */
export const gaps: ReadonlyMap<string, { readonly gap: Gap; readonly late: number | null; readonly stood: number | null; readonly date: string }> = new Map();
for (const [i, [, , , , , , , earlier, stood]] of raw.entries()) {
  if (earlier === null) continue;
  const one = all[i]!, before = typeof earlier === 'number' ? all[earlier] : undefined, part = typeof earlier === 'object' ? earlier.part : 0;
  const gap = before ? gapBetween(one, before, stood!) : earlier === 'none' ? 'none' : 'part';
  if (gap) (gaps as Map<string, unknown>).set(one.flight, { gap, late: before?.late ?? null, stood, date: otherDay(part, { day: 'numeric', month: 'long' }) });
  else (handovers as Handover[]).push({ handover: one.flight, before: before!.flight, after: one.flight });
}

const cities = record.airports.map(([, city]) => city as string), short = cities.map((city) => city.replace(/, .*/, ''));
/** A city by its name. Where two have the same one the state comes along, and where one city has two airports the code. */
function nameAt(i: number): string {
  if (short.filter((one) => one === short[i]).length === 1) return short[i]!;
  return cities.filter((one) => one === cities[i]).length > 1 ? `${short[i]} (${record.airports[i]![0]})` : cities[i]!;
}
/** How often each value comes. */
export function tally<Row>(rows: readonly Row[], of: (one: Row) => string): ReadonlyMap<string, number> {
  const count = new Map<string, number>();
  for (const one of rows) count.set(of(one), (count.get(of(one)) ?? 0) + 1);
  return count;
}
const leaving = tally(lateOnes, ({ from }) => from);
export const airports: readonly Airport[] = record.airports.map(([airport, , , , flew], i) => ({ airport: airport as string, name: nameAt(i), flew: flew as number, late: leaving.get(airport as string) ?? 0 }));
/** Where an airport stands on the drawing of the country, which is 975 by 610. */
export const spots = record.airports.map(([, , x, y]) => ({ x: x as number, y: y as number }));

const byKey = new Map(flights.map((one) => [one.flight, one])), byCode = new Map(airports.map((one) => [one.airport, one]));
export const flightOf = (key: string): Flight => byKey.get(key)!;
export const airportOf = (code: string): Airport => byCode.get(code)!;
export const nameOf = (code: string): string => airportOf(code).name;

export const { planned, cancelled, turnedAway, airlines, source } = record;
