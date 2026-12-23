/**
 * Which flight of the same plane came before each one.
 *
 * On a bad day planes do not fly in the order of the plan, so this goes by the time each flight really left. A flight
 * here has a `plane`, a `from`, a `to` and a `day` that is a number. It was `planned` to leave and `lands` at times of
 * the two airports, like `0920`. In minutes it `takes` so long by the plan, `left` so much after it, and was so `late`
 * at the other end, or null when it never came there. `flew` is false when it was cancelled. And `brought` is the plane
 * that came in with it, or null: a flight that had to land somewhere else may end there, or go on with another plane.
 */
const DAY = 1440;
const minutes = (time) => Math.floor(time / 100) * 60 + (time % 100);
const inside = (map, key) => map.get(key) ?? map.set(key, new Map()).get(key);

/**
 * How many minutes the clock of each airport is ahead of the one in Chicago. The record does not say it. But a flight
 * has two planned times and the minutes between them, and what is left over is the difference of the two clocks. A
 * few flights have a slip in these, so what most of them say is taken.
 */
export function clocksOf(flights) {
  const heard = new Map();
  for (const { from, to, planned, lands, takes } of flights) {
    const ahead = minutes(lands) - minutes(planned) - takes;
    for (const [here, there, by] of [[from, to, ahead], [to, from, -ahead]]) {
      const says = inside(inside(heard, here), there), clock = (by + 2 * DAY) % DAY;
      says.set(clock, (says.get(clock) ?? 0) + 1);
    }
  }
  const clocks = new Map([['ORD', 0]]);
  // a map also goes through what comes in on the way, so this reaches every airport
  for (const [here, ahead] of clocks) for (const [there, says] of heard.get(here) ?? []) {
    const [[by]] = [...says].sort(([, a], [, b]) => b - a);
    // from 8 hours behind to 16 ahead: Hawaii is 5 behind, and Guam is 15 ahead and not 9 behind
    if (!clocks.has(there)) clocks.set(there, ((ahead + by + 480 + DAY) % DAY) - 480);
  }
  return clocks;
}

/** When a flight was to leave, when it left, and when it came in, all in minutes on the clock of Chicago. */
export function timesOf({ day, from, planned, takes, left, late }, clocks) {
  const at = day * DAY + minutes(planned) - clocks.get(from);
  return { planned: at, left: at + left, came: late === null ? null : at + takes + late };
}

/**
 * For each flight the last one that its plane flew before it. Or that one as `{ part }`, when the plane flew only a part
 * of it: up to where it had to land, or on from there. A cancelled flight moves no plane.
 */
export function flightsBefore(flights, clocks) {
  const turns = [];
  for (const one of flights.filter(({ flew }) => flew)) {
    const { left, came } = timesOf(one, clocks);
    turns.push({ at: left, plane: one.plane, one });
    // a second plane had it just before it came in, and that is enough to put this into the order of what that plane flew
    if (one.brought !== null && one.brought !== one.plane) turns.push({ at: came, plane: one.brought, one, second: true });
  }
  const before = new Map(), last = new Map();
  for (const { plane, one, second } of turns.sort((a, b) => a.at - b.at)) {
    if (!second && last.has(plane)) before.set(one, last.get(plane));
    last.set(plane, !second && one.brought === plane ? one : { part: one });
  }
  return before;
}
