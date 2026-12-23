/** Where most of the minutes of a flight began, and when the record does not say it. */
import { added, wayTo } from './chain';
import { lateOnes, type Flight } from './flights';

type Way = readonly Flight[];
/** The minutes that came with the plane, as far as the flight before had them. */
const passed = (way: Way, i: number): number => (i ? Math.min(way[i]!.handed!, way[i - 1]!.late) : 0);
/** The minutes of a flight of which the record does not say where they are from. */
const unplaced = (way: Way, i: number): number => way[i]!.late - added(way[i]!) - passed(way, i);

/**
 * Follows some of the minutes of each flight, `at`, to the last one, and says how many of them it can still have: at
 * least, and at most. Between two flights a plane makes up time, and the record does not say which minutes those were.
 * At worst it was these first, and at best all the others.
 */
export function reach(way: Way, at: (i: number) => number): readonly [least: number, most: number] {
  let least = 0, most = 0;
  way.forEach((_, i) => {
    if (i) {
      least = Math.max(0, least - (way[i - 1]!.late - passed(way, i)));
      most = Math.min(most, passed(way, i));
    }
    least += at(i);
    most += at(i);
  });
  return [least, most];
}

export type Origin =
  /** This flight brought more than half of the minutes, whichever ones the plane made up. `all` when it brought every one of them. */
  | { readonly says: 'one'; readonly at: Flight; readonly all: boolean }
  /** No flight did, even if it brought all the minutes without a place as well. */
  | { readonly says: 'several' }
  /**
   * The record does not say it. The walk back came to a `stop`, and half of the minutes or more can be from before it.
   * Or it matters which ones the plane `made up`. Or the `rest` makes the difference: up to so many without a place.
   */
  | { readonly says: 'unknown'; readonly because: 'stop' | 'made up' | 'rest'; readonly rest: number };

function find(one: Flight): Origin {
  const way = wayTo(one), half = one.late / 2;
  /** The new minutes of flight `n`, and with them those without a place if they count for it too. */
  const own = (n: number, more = false) => reach(way, (i) => (i === n ? added(way[i]!) : 0) + (more ? unplaced(way, i) : 0));
  for (const [n, at] of way.entries()) {
    const [least] = own(n);
    if (least > half) return { says: 'one', at, all: least === one.late };
  }
  if (way.every((_, n) => own(n, true)[1] <= half)) return { says: 'several' };
  // the first flight has minutes without a place only where the record stops
  const [, before] = reach(way, (i) => (i ? 0 : unplaced(way, 0))), [, rest] = reach(way, (i) => unplaced(way, i));
  return { says: 'unknown', because: before >= half ? 'stop' : way.some((_, n) => own(n)[1] > half) ? 'made up' : 'rest', rest };
}
const found = new Map<string, Origin>();
/** Where most of the minutes of this flight began. */
export function originOf(one: Flight): Origin {
  const known = found.get(one.flight) ?? find(one);
  found.set(one.flight, known);
  return known;
}

/** Of all late flights: how many times most of the delay began on that flight itself, on one before it, bit by bit on several, or the record does not say. */
export const answers = { itself: 0, earlier: 0, several: 0, unknown: 0 };
for (const one of lateOnes) {
  const origin = originOf(one);
  answers[origin.says !== 'one' ? origin.says : origin.at === one ? 'itself' : 'earlier']++;
}
