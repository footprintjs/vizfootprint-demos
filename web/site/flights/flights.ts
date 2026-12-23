/** One bad day, as tables: the late flights, the flight before each of them, and the airports. */
import record from '../../../data/flights/2026-07-06.json';

/** Why a flight can be late, beside a plane that came in late. These minutes are new ones. */
export const reasons = ['airline', 'weather', 'system', 'security'] as const;
export type Reason = (typeof reasons)[number];

export type Flight = {
  /** The key: where from, when, and with which plane. No plane leaves twice in one minute. */
  readonly flight: string;
  readonly plane: string;
  readonly from: string;
  readonly to: string;
  /** False for a flight of the evening before. It is here because a late one follows it. */
  readonly today: boolean;
  /** The part of the day it was planned to leave in, as `18–21`. All times are those of the airport it leaves from. */
  readonly part: string;
  readonly planned: string;
  /** Minutes after the plan at the other end. */
  readonly late: number;
  /** Minutes it was late because its plane came in late. Null when no reason is kept. */
  readonly handed: number | null;
} & Readonly<Record<Reason, number | null>>;
export type Airport = {
  readonly airport: string;
  readonly name: string;
  /** How many flights left here on that day, and how many of them came in late. */
  readonly flew: number;
  readonly late: number;
};
/** Two flights of one plane, the second one late because of the first. */
export type Handover = { readonly handover: string; readonly before: string; readonly after: string };

type Raw = readonly [plane: string, from: string, to: string, day: number, planned: string, late: number, why: readonly number[] | null, earlier: number | 'none' | 'elsewhere' | 'turned away' | null];
const raw = record.flights as unknown as readonly Raw[];
const two = (n: number): string => String(n).padStart(2, '0');
/** The day in parts of three hours. */
export const parts = Array.from({ length: 8 }, (_, i) => `${two(3 * i)}–${two(3 * i + 3)}`);

const all: readonly Flight[] = raw.map(([plane, from, to, day, at, late, why]) => {
  const planned = `${at.slice(0, 2)}:${at.slice(2)}`;
  return {
    flight: `${from} ${day ? 'Sunday ' : ''}${planned} ${plane}`, plane, from, to, today: !day, part: parts[Math.floor(Number(planned.slice(0, 2)) / 3)]!, planned, late,
    airline: why?.[0] ?? null, weather: why?.[1] ?? null, system: why?.[2] ?? null, security: why?.[3] ?? null, handed: why?.[4] ?? null,
  };
});
/** All rows of the page: the late flights, and the ones before them that were a little late. */
export const flights = all.filter(({ late }) => late > 0);
/** The rows a person can ask about: 15 minutes late or more, on that day. */
export const lateOnes = flights.filter(({ today, late }) => today && late >= 15);

/**
 * Why the record does not say where the minutes came from that came with the plane. The plane flew no earlier flight,
 * or that one ended elsewhere, or it was sent to another airport. Or there is one, and it was `on time`, or `too little`
 * late: it cannot hand on what it did not have.
 */
export type Gap = 'none' | 'elsewhere' | 'turned away' | 'on time' | 'too little';
/** The airlines count these minutes in ways of their own, so a few more may go on. The record itself asks no question under 15. */
const NEAR = 15;
const gapBetween = (before: Flight, { handed }: Flight): Gap | undefined => (before.late <= 0 ? 'on time' : handed! - before.late >= NEAR ? 'too little' : undefined);

export const handovers: readonly Handover[] = [];
/** Where a walk back stops though the plane came in late, and the flight before if there is one. */
export const gaps: ReadonlyMap<string, { readonly gap: Gap; readonly before?: Flight }> = new Map();
for (const [i, [, , , , , , , earlier]] of raw.entries()) {
  if (earlier === null) continue;
  const { flight } = all[i]!, before = typeof earlier === 'number' ? all[earlier]! : undefined, gap = before ? gapBetween(before, all[i]!) : (earlier as Gap);
  if (gap) (gaps as Map<string, unknown>).set(flight, { gap, before });
  else (handovers as Handover[]).push({ handover: flight, before: before!.flight, after: flight });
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
