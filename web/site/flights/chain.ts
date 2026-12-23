/** The day of one plane: which flight handed its delay on to which, and where a walk back ends. */
import { flightOf, gaps, handovers, reasons, type Flight, type Gap, type Reason } from './flights';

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

/** All new minutes of a flight together. */
export const added = (one: Flight): number => newMinutes(one).reduce((sum, { minutes }) => sum + minutes, 0);

/**
 * Why a walk back goes no further than this flight, though some of its minutes may have begun before it. `little`: it
 * was less than 15 minutes late, and then no reason is kept. `turned away`: none is kept for such a flight either. Or
 * the flight before cannot be the one. Undefined when none of its minutes came with the plane.
 */
export type Stop = 'little' | 'turned away' | Gap;
export const stopAt = (first: Flight): Stop | undefined => (first.turnedAway ? 'turned away' : first.handed === null ? 'little' : gaps.get(first.flight)?.gap);
