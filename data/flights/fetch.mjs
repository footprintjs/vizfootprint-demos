#!/usr/bin/env node
/**
 * One day of flights in the United States: every late one, and the flight of the same plane before it.
 *
 *   npm run data:flights                 # 2026-07-06
 *   npm run data:flights -- 2026-07-08   # another day, into a file of its own
 *
 * The record says HOW MANY minutes a flight was late because its plane came late. It does not say which flight that
 * was. This script works it out, from all flights of two days: it is the last flight of the same plane before this one,
 * when that one ended where this one begins. Where it cannot tell, it says why.
 *
 * The files it reads stay in `raw/`, which git leaves out. It needs `unzip`.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { placeOf } from './projection.mjs';

const day = process.argv[2] ?? '2026-07-06', [year, month, date] = day.split('-').map(Number);
if (!(date > 1)) throw new Error(`${day}: a day needs the evening before it, and that is in the file of another month`);
const eve = `${day.slice(0, 8)}${String(date - 1).padStart(2, '0')}`;
const FLIGHTS = `https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_${year}_${month}.zip`;
const AIRPORTS = 'https://davidmegginson.github.io/ourairports-data/airports.csv';

const raw = fileURLToPath(new URL('raw/', import.meta.url));
mkdirSync(raw, { recursive: true });
/** Downloads a file once. */
async function file(address) {
  const path = raw + address.split('/').at(-1);
  if (!existsSync(path)) {
    const answer = await fetch(address);
    if (!answer.ok) throw new Error(`${address} answered ${answer.status}`);
    writeFileSync(path, Buffer.from(await answer.arrayBuffer()));
  }
  return path;
}
/** One line of a table with commas, where a cell may stand in quotes. */
const cells = (line) => [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(([, quoted, plain]) => (quoted === undefined ? plain : quoted.replaceAll('""', '"')));

const zip = await file(FLIGHTS);
const lines = createInterface({ input: spawn('unzip', ['-p', zip, '*.csv'], { stdio: ['ignore', 'pipe', 'inherit'] }).stdout, crlfDelay: Infinity });
let head;
const all = [];
for await (const line of lines) {
  if (!head) head = cells(line);
  else if (line.includes(day) || line.includes(eve)) {
    const row = cells(line), of = (name) => row[head.indexOf(name)];
    if (of('FlightDate').startsWith(day) || of('FlightDate').startsWith(eve)) all.push(of);
  }
}
const minutes = (clock) => Math.floor(clock / 100) * 60 + (clock % 100);
const whole = (cell) => (cell === '' ? null : Math.round(Number(cell)));

// What time it is where, against Chicago: a planned time of arrival, less the time of departure and the time it takes, is the difference of the two clocks.
const heard = new Map();
for (const of of all) {
  if (of('CRSElapsedTime') === '') continue;
  const apart = (((minutes(of('CRSArrTime')) - minutes(of('CRSDepTime')) - whole(of('CRSElapsedTime'))) % 1440) + 1440) % 1440;
  for (const [from, to, by] of [[of('Origin'), of('Dest'), apart], [of('Dest'), of('Origin'), -apart]]) heard.set(from, [...(heard.get(from) ?? []), [to, by]]);
}
const clock = new Map([['ORD', 0]]);
for (const from of clock.keys()) for (const [to, by] of heard.get(from)) if (!clock.has(to)) clock.set(to, ((clock.get(from) + by + 2160) % 1440) - 720);

const flights = all.map((of) => ({
  plane: of('Tail_Number'), from: of('Origin'), to: of('Dest'), today: of('FlightDate').startsWith(day), planned: of('CRSDepTime'), late: whole(of('ArrDelay')),
  flew: Number(of('Cancelled')) === 0, turnedAway: Number(of('Diverted')) === 1, airline: of('Reporting_Airline'),
  why: of('CarrierDelay') === '' ? null : ['CarrierDelay', 'WeatherDelay', 'NASDelay', 'SecurityDelay', 'LateAircraftDelay'].map((name) => whole(of(name))),
  at: (of('FlightDate').startsWith(day) ? 1440 : 0) + minutes(of('CRSDepTime')) - clock.get(of('Origin')),
})).sort((a, b) => a.at - b.at || (a.plane < b.plane ? -1 : 1));

const last = new Map();
for (const one of flights) {
  if (!one.flew || !one.plane) continue;
  const before = last.get(one.plane);
  if (!before) one.gap = 'none';
  else if (before.turnedAway) one.gap = 'turned away';
  else if (before.to !== one.from) one.gap = 'elsewhere';
  else one.earlier = before;
  last.set(one.plane, one);
}

const today = flights.filter(({ today }) => today), late = today.filter(({ flew, late }) => flew && late >= 15);
const handed = ({ why }) => why !== null && why[4] > 0;
const kept = new Set(late);
for (const one of kept) if (handed(one) && one.earlier) kept.add(one.earlier);
const rows = flights.filter((one) => kept.has(one)), number = new Map(rows.map((one, i) => [one, i]));

const [columns, ...known] = readFileSync(await file(AIRPORTS), 'utf8').trim().split('\n').map(cells);
const where = new Map(known.flatMap((row) => { const at = [Number(row[columns.indexOf('longitude_deg')]), Number(row[columns.indexOf('latitude_deg')])]; return [[row[columns.indexOf('ident')], at], [row[columns.indexOf('iata_code')], at]]; }));
const cities = new Map(all.flatMap((of) => [[of('Origin'), of('OriginCityName')], [of('Dest'), of('DestCityName')]]));
const airports = [...new Set([...today, ...rows].flatMap(({ from, to }) => [from, to]))].sort().map((code) => {
  // an airport that took a new code since then is found by the older of its names
  const at = placeOf(where.get(code) ?? where.get(`K${code}`));
  if (!at) throw new Error(`${code} has no place on the map`);
  return [code, cities.get(code), ...at.map((n) => Math.round(n * 10) / 10), today.filter(({ flew, from }) => flew && from === code).length];
});

const list = (all) => `[\n${all.map((one) => `  ${JSON.stringify(one)}`).join(',\n')}\n ]`;
const facts = {
  day, retrievedAt: new Date().toISOString().slice(0, 10),
  source: { flights: FLIGHTS, sha256: createHash('sha256').update(readFileSync(zip)).digest('hex'), airports: AIRPORTS },
  planned: today.length, cancelled: today.filter(({ flew }) => !flew).length, turnedAway: today.filter(({ turnedAway }) => turnedAway).length,
  airlines: new Set(today.map(({ airline }) => airline)).size, planes: new Set(today.map(({ plane }) => plane).filter(Boolean)).size,
};
writeFileSync(new URL(`${day}.json`, import.meta.url), `${JSON.stringify(facts, null, 1).slice(0, -2)},
 "airportColumns": ["airport", "city", "x", "y", "flew"],
 "airports": ${list(airports)},
 "flightColumns": ["plane", "from", "to", "day", "planned", "late", "why", "earlier"],
 "flights": ${list(rows.map((one) => [one.plane, one.from, one.to, one.today ? 0 : -1, one.planned, one.late, one.why, handed(one) ? (one.earlier ? number.get(one.earlier) : one.gap ?? 'none') : null]))}
}
`);
const gaps = Object.entries(Object.groupBy(rows.filter((one) => handed(one) && !one.earlier), ({ gap }) => gap ?? 'none')).map(([gap, { length }]) => `${gap} ${length}`);
console.log(`${day}: ${today.length} planned, ${late.length} late, ${rows.length} kept, ${airports.length} airports; no earlier flight: ${gaps.join(', ')}`);
