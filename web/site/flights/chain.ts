/** The day of one plane: which flight handed its delay on to which, where a walk back ends, and why there. */
import { flightOf, gaps, handovers, lateOnes, reasons, type Flight, type Gap, type Reason } from './flights';

const before = new Map(handovers.map((one) => [one.after, one.before])), after = new Map(handovers.map((one) => [one.before, one.after]));

/** All flights that hang together with this one, from the first to the last. */
export function chainOf(key: string): readonly Flight[] {
  let first = key;
  while (before.has(first)) first = before.get(first)!;
  const chain = [flightOf(first)];
  while (after.has(chain.at(-1)!.flight)) chain.push(flightOf(after.get(chain.at(-1)!.flight)!));
  return chain;
}
/** The walk back from a flight, turned round: from where it ends to the flight itself. */
export function wayTo(one: Flight): readonly Flight[] {
  const chain = chainOf(one.flight);
  return chain.slice(0, chain.indexOf(one) + 1);
}

/** The new minutes of a flight, by reason, the most first. Minutes that were handed on are not among them. */
export const newMinutes = (one: Flight): readonly { readonly reason: Reason; readonly minutes: number }[] =>
  reasons.map((reason) => ({ reason, minutes: one[reason] ?? 0 })).filter(({ minutes }) => minutes > 0).sort((a, b) => b.minutes - a.minutes);

/** All new minutes of some flights together. */
export const added = (flights: readonly Flight[]): number => flights.flatMap(newMinutes).reduce((sum, { minutes }) => sum + minutes, 0);

/**
 * How a walk back ends, by its first flight. `cause`: most of its minutes were new, and the record says why. `little`:
 * it was less than 15 minutes late, and then no reason is kept. Otherwise half of them or more came with the plane, and
 * the record does not say from where.
 */
export type End = 'cause' | 'little' | Gap;
export const endOf = (first: Flight): End => (first.handed === null ? 'little' : first.handed < added([first]) ? 'cause' : gaps.get(first.flight)!.gap);

/** The late flights that lost time because their plane came in late, and how often each end of the walk back comes. */
export const handedOn = lateOnes.filter(({ handed }) => handed! > 0);
export const ends: Readonly<Record<End, number>> = (() => {
  const count: Record<End, number> = { cause: 0, little: 0, 'on time': 0, 'too little': 0, none: 0, elsewhere: 0, 'turned away': 0 };
  for (const one of handedOn) count[endOf(wayTo(one)[0]!)]++;
  return count;
})();
