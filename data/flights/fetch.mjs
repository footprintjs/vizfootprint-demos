#!/usr/bin/env node
/**
 * One day of flights in the United States: every late one, and the flights of the same plane that led to it.
 *
 *   npm run data:flights                 # 2026-07-06
 *   npm run data:flights -- 2026-07-08   # another day, into a file of its own
 *
 * The record says HOW MANY minutes a flight was late because its plane came late. It does not say which flight that
 * was. This script finds the last flight of the same plane before this one, among all flights of the month so far, and
 * writes it down beside it. If that flight can explain the minutes is for the page to judge.
 *
 * The files it reads stay in `raw/`, which git leaves out. It needs `unzip`.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { clocksOf, flightsBefore, timesOf } from './before.mjs';
import { placeOf } from './projection.mjs';

const day = process.argv[2] ?? '2026-07-06', [year, month, date] = day.split('-').map(Number);
if (!(date > 1)) throw new Error(`${day}: a day needs the one before it, and that is in the file of another month`);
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
const whole = (cell) => (cell === '' ? null : Math.round(Number(cell)));

const zip = await file(FLIGHTS), cities = new Map(), flights = [];
let head;
for await (const line of createInterface({ input: spawn('unzip', ['-p', zip, '*.csv'], { stdio: ['ignore', 'pipe', 'inherit'] }).stdout, crlfDelay: Infinity })) {
  const row = cells(line);
  if (!head) { head = new Map(row.map((name, i) => [name, i])); continue; }
  const of = (name) => row[head.get(name)];
  if (of('FlightDate') > day) continue;
  for (const end of ['Origin', 'Dest']) cities.set(of(end), of(`${end}CityName`));
  const turnedAway = Number(of('Diverted')) === 1;
  flights.push({
    plane: of('Tail_Number'), airline: of('Reporting_Airline'), from: of('Origin'), to: of('Dest'), day: Number(of('FlightDate').slice(8)),
    planned: of('CRSDepTime'), lands: of('CRSArrTime'), takes: whole(of('CRSElapsedTime')), left: whole(of('DepDelay')),
    // one that was sent to another airport first has its delay in a column of its own, and none when it never came
    late: whole(of(turnedAway ? 'DivArrDelay' : 'ArrDelay')), flew: Number(of('Cancelled')) === 0, turnedAway,
    why: of('CarrierDelay') === '' ? null : ['CarrierDelay', 'WeatherDelay', 'NASDelay', 'SecurityDelay', 'LateAircraftDelay'].map((name) => whole(of(name))),
  });
}
const clocks = clocksOf(flights), before = flightsBefore(flights, clocks);

const today = flights.filter((one) => one.day === date), straight = today.filter(({ flew, turnedAway }) => flew && !turnedAway);
const handed = ({ why }) => why !== null && why[4] > 0;
const kept = new Set(straight.filter(({ late }) => late >= 15));
// a set also goes through what comes in on the way, so this follows each plane back
for (const one of kept) if (handed(one) && before.has(one)) kept.add(before.get(one));
const rows = [...kept].map((one) => ({ one, at: timesOf(one, clocks).planned })).sort((a, b) => a.at - b.at || (a.one.plane < b.one.plane ? -1 : 1)).map(({ one }) => one), number = new Map(rows.map((one, i) => [one, i]));

/** The flight before by its row, and how many minutes after it came in this one was to leave. */
function led(one) {
  if (!handed(one)) return [null, null];
  if (!before.has(one)) return ['none', null];
  const { came } = timesOf(before.get(one), clocks);
  return [number.get(before.get(one)), came === null ? null : timesOf(one, clocks).planned - came];
}

const [columns, ...known] = readFileSync(await file(AIRPORTS), 'utf8').trim().split('\n').map(cells), column = (row, name) => row[columns.indexOf(name)];
const where = new Map(known.flatMap((row) => { const at = [Number(column(row, 'longitude_deg')), Number(column(row, 'latitude_deg'))]; return [[column(row, 'ident'), at], [column(row, 'iata_code'), at]]; }));
const airports = [...new Set([...today, ...rows].flatMap(({ from, to }) => [from, to]))].sort().map((code) => {
  // an airport that took a new code since then is found by the older of its names
  const at = placeOf(code, where.get(code) ?? where.get(`K${code}`));
  return [code, cities.get(code), ...at.map((n) => Math.round(n * 10) / 10), straight.filter(({ from }) => from === code).length];
});

const list = (all) => `[\n${all.map((one) => `  ${JSON.stringify(one)}`).join(',\n')}\n ]`;
const facts = {
  day, retrievedAt: new Date().toISOString().slice(0, 10),
  source: { flights: FLIGHTS, sha256: createHash('sha256').update(readFileSync(zip)).digest('hex'), airports: AIRPORTS },
  planned: today.length, cancelled: today.filter(({ flew }) => !flew).length, turnedAway: today.filter(({ turnedAway }) => turnedAway).length,
  airlines: new Set(today.map(({ airline }) => airline)).size,
};
writeFileSync(new URL(`${day}.json`, import.meta.url), `${JSON.stringify(facts, null, 1).slice(0, -2)},
 "airportColumns": ["airport", "city", "x", "y", "flew"],
 "airports": ${list(airports)},
 "flightColumns": ["plane", "from", "to", "day", "planned", "late", "why", "before", "stood"],
 "flights": ${list(rows.map((one) => [one.plane, one.from, one.to, one.day - date, one.planned, one.late, one.turnedAway ? 'turned away' : one.why, ...led(one)]))}
}
`);
const days = Object.entries(Object.groupBy(rows, (one) => one.day - date)).map(([n, { length }]) => `${n}: ${length}`);
console.log(`${day}: ${today.length} planned, ${straight.filter(({ late }) => late >= 15).length} late, ${airports.length} airports, ${rows.length} flights kept (by day ${days.join(', ')})`);
