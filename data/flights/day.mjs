/** One day out of the bureau's table: every flight that came in late, and the flights of the same plane that led to it. */
import { clocksOf, flightsBefore, timesOf } from './before.mjs';

const whole = (cell) => (cell === '' ? null : Math.round(Number(cell)));

/** One row of the bureau's table as a flight. `of` gives a cell by the name of its column. */
export function flightOf(of) {
  const plane = of('Tail_Number'), turnedAway = Number(of('Diverted')) === 1;
  // one that had to land somewhere else first has its delay in a column of its own, and none when it never came
  const late = whole(of(turnedAway ? 'DivArrDelay' : 'ArrDelay'));
  return {
    plane, airline: of('Reporting_Airline'), from: of('Origin'), to: of('Dest'), day: Number(of('FlightDate').slice(8)),
    planned: of('CRSDepTime'), lands: of('CRSArrTime'), takes: whole(of('CRSElapsedTime')), left: whole(of('DepDelay')),
    late, flew: Number(of('Cancelled')) === 0, turnedAway,
    // it may go on from there with another plane: the last one that is written down brought it to its end
    brought: !turnedAway ? plane : late === null ? null : [5, 4, 3, 2, 1].map((stop) => of(`Div${stop}TailNum`)).find(Boolean) ?? plane,
    why: of('CarrierDelay') === '' ? null : ['CarrierDelay', 'WeatherDelay', 'NASDelay', 'SecurityDelay', 'LateAircraftDelay'].map((name) => whole(of(name))),
  };
}

/**
 * What the file of a day holds. `flights` are those of the whole month. Those up to the day would not do: a flight that
 * leaves a day late may follow one of the next day.
 */
export function dayOf(flights, date) {
  const clocks = clocksOf(flights), before = flightsBefore(flights, clocks);
  const today = flights.filter(({ day }) => day === date), straight = today.filter(({ flew, turnedAway }) => flew && !turnedAway);
  /** The flight before, for one that lost time because its plane came in late. */
  const ledBy = (one) => (one.why?.[4] > 0 ? before.get(one) ?? 'none' : null);

  const kept = new Set(straight.filter(({ late }) => late >= 15));
  // a set also goes through what comes in on the way, so this follows each plane back
  for (const one of kept) if (ledBy(one)?.plane) kept.add(ledBy(one));
  const rows = [...kept].map((one) => ({ one, at: timesOf(one, clocks).planned })).sort((a, b) => a.at - b.at || (a.one.plane < b.one.plane ? -1 : 1)).map(({ one }) => one);
  const number = new Map(rows.map((one, i) => [one, i]));

  return {
    planned: today.length, cancelled: today.filter(({ flew }) => !flew).length, turnedAway: today.filter(({ turnedAway }) => turnedAway).length,
    airlines: new Set(today.map(({ airline }) => airline)).size,
    airports: [...new Set([...today, ...rows].flatMap(({ from, to }) => [from, to]))].sort().map((airport) => ({ airport, flew: straight.filter(({ from }) => from === airport).length })),
    flights: rows.map((one) => {
      const earlier = ledBy(one), { plane, part } = earlier ?? {};
      const led = plane ? [number.get(earlier), timesOf(one, clocks).planned - timesOf(earlier, clocks).came] : [part ? { part: part.day - date } : earlier, null];
      return [one.plane, one.from, one.to, one.day - date, one.planned, one.late, one.turnedAway ? 'turned away' : one.why, ...led];
    }),
  };
}
