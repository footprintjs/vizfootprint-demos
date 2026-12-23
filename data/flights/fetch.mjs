#!/usr/bin/env node
/**
 * One day of flights in the United States: every late one, and the flights of the same plane that led to it.
 *
 *   npm run data:flights                 # 2026-07-06
 *   npm run data:flights -- 2026-07-08   # another day, into a file of its own
 *
 * The record says HOW MANY minutes a flight was late because its plane came late. It does not say which flight that
 * was. This script finds the last flight of the same plane before this one, among all flights of the month, and writes
 * it down beside it. If that flight can explain the minutes is for the page to judge.
 *
 * The files it reads stay in `raw/`, which git leaves out. It needs `unzip`.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { dayOf, flightOf } from './day.mjs';
import { placeOf } from './projection.mjs';

const day = process.argv[2] ?? '2026-07-06', [year, month, date] = day.split('-').map(Number);
// a flight can be late by more than a day, and then its plane may have flown one of the next two days before it
if (!(date > 1 && date <= new Date(Date.UTC(year, month, 0)).getUTCDate() - 2)) throw new Error(`${day}: a day needs the one before it and the two after it, and the file of a month has only its own`);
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

const zip = await file(FLIGHTS), cities = new Map(), flights = [];
let head;
for await (const line of createInterface({ input: spawn('unzip', ['-p', zip, '*.csv'], { stdio: ['ignore', 'pipe', 'inherit'] }).stdout, crlfDelay: Infinity })) {
  const row = cells(line);
  if (!head) { head = new Map(row.map((name, i) => [name, i])); continue; }
  const of = (name) => row[head.get(name)];
  for (const end of ['Origin', 'Dest']) cities.set(of(end), of(`${end}CityName`));
  flights.push(flightOf(of));
}
const found = dayOf(flights, date);

const [columns, ...known] = readFileSync(await file(AIRPORTS), 'utf8').trim().split('\n').map(cells), column = (row, name) => row[columns.indexOf(name)];
const where = new Map(known.flatMap((row) => { const at = [Number(column(row, 'longitude_deg')), Number(column(row, 'latitude_deg'))]; return [[column(row, 'ident'), at], [column(row, 'iata_code'), at]]; }));
const airports = found.airports.map(({ airport, flew }) => {
  // an airport that took a new code since then is found by the older of its names
  const at = placeOf(airport, where.get(airport) ?? where.get(`K${airport}`));
  return [airport, cities.get(airport), ...at.map((n) => Math.round(n * 10) / 10), flew];
});

const list = (all) => `[\n${all.map((one) => `  ${JSON.stringify(one)}`).join(',\n')}\n ]`;
const facts = {
  day, retrievedAt: new Date().toISOString().slice(0, 10),
  source: { flights: FLIGHTS, sha256: createHash('sha256').update(readFileSync(zip)).digest('hex'), airports: AIRPORTS },
  planned: found.planned, cancelled: found.cancelled, turnedAway: found.turnedAway, airlines: found.airlines,
};
writeFileSync(new URL(`${day}.json`, import.meta.url), `${JSON.stringify(facts, null, 1).slice(0, -2)},
 "airportColumns": ["airport", "city", "x", "y", "flew"],
 "airports": ${list(airports)},
 "flightColumns": ["plane", "from", "to", "day", "planned", "late", "why", "before", "stood"],
 "flights": ${list(found.flights)}
}
`);
const days = Object.entries(Object.groupBy(found.flights, ([, , , n]) => n)).map(([n, { length }]) => `${n}: ${length}`);
console.log(`${day}: ${found.planned} planned, ${airports.length} airports, ${found.flights.length} flights kept (by day ${days.join(', ')})`);
