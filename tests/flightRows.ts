/** The rows of `data/flights/2026-07-06.json` by name, read without the code of the page, so that a test can count them and walk them for itself. */
import record from '../data/flights/2026-07-06.json';
import type { Stop } from '../web/site/flights/chain';

export type Reason = 'airline' | 'weather' | 'system' | 'security';
export type Row = {
  readonly plane: string; readonly from: string; readonly to: string;
  /** 0 is the day itself, and -1 the day before it. */
  readonly day: number; readonly planned: string; readonly late: number;
  /** It had to land somewhere else first. */
  readonly away: boolean;
  /** The new minutes, the most first, and all of them together. The others came with the plane: null when no reason is kept. */
  readonly fresh: readonly (readonly [Reason, number])[]; readonly own: number; readonly handed: number | null;
  /** The number of the row of the flight before it, or the day of one that this plane flew only a part of. And how many minutes it came in before this one was to leave. */
  readonly before: number | 'none' | { readonly part: number } | null; readonly stood: number | null;
};
type Raw = readonly [string, string, string, number, string, number, readonly number[] | 'turned away' | null, number | 'none' | { readonly part: number } | null, number | null];

export const rows: readonly Row[] = (record.flights as unknown as readonly Raw[]).map(([plane, from, to, day, planned, late, why, before, stood]) => {
  const [airline = 0, weather = 0, system = 0, security = 0, handed = null] = Array.isArray(why) ? (why as readonly number[]) : [];
  const fresh = Object.entries({ airline, weather, system, security }).filter(([, minutes]) => minutes > 0).sort(([, a], [, b]) => b - a) as [Reason, number][];
  return { plane, from, to, day, planned, late, away: why === 'turned away', fresh, own: airline + weather + system + security, handed, before, stood };
});
/** The key a flight has on the page. */
export const keyOf = ({ from, day, planned, plane }: Row): string => `${from} ${['Tuesday ', '', 'Sunday ', 'Saturday ', 'Friday ', 'Thursday ', 'Wednesday '][1 - day]}${planned.replace(/..$/, ':$&')} ${plane}`;

/** The late flights of the day, and those of them that lost time because their plane came in late. */
export const today = rows.filter(({ day, late, away }) => day === 0 && !away && late >= 15), asked = today.filter(({ handed }) => handed! > 0);

/** The walk back from a flight, done a second time with a plain loop: the rows it goes through, and why it goes no further. */
export function back(one: Row): { readonly way: readonly Row[]; readonly stop: Stop | undefined } {
  const way = [one];
  for (;;) {
    const [{ from, away, handed, before, stood }] = way as [Row];
    if (away) return { way, stop: 'turned away' };
    if (handed === null) return { way, stop: 'little' };
    if (handed === 0) return { way, stop: undefined };
    if (typeof before !== 'number') return { way, stop: before === 'none' ? 'none' : 'part' };
    const { to, late } = rows[before]!;
    if (to !== from) return { way, stop: 'elsewhere' };
    if (stood! > 120) return { way, stop: 'long before' };
    if (late <= 0) return { way, stop: 'on time' };
    if (handed - late > 14) return { way, stop: 'too little' };
    way.unshift(rows[before]!);
  }
}
