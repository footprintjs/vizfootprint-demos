/** What stands in the row of each flight, and how high the row is: words take a second line where one has no room for them. All sizes are in letters high. */
import { newMinutes } from './chain';
import { nameOf, type Flight, type Reason } from './flights';
import type { Origin } from './origin';
import { beginWords, lateWords, shortWords, span } from './words';

/** Words that stay together, with the colour of a reason before them if they are about one. */
export interface Word { readonly word: string; readonly reason?: Reason }
export type Line = readonly Word[];

/** How wide a letter is on average, beside its height, and a bold one. */
export const WIDE = 0.54;
const BOLD = 0.6;
/** Where the words begin, beside the number of the flight, and what is left free at the right. */
export const LEFT = 2.6, RIGHT = 0.8;
/** The small letters under the bar and between two rows. */
export const SMALL = 0.88;

export const lettersOf = (line: Line): number => line.reduce((sum, { word, reason }) => sum + word.length + (reason ? 2 : 0) + 1, -1);
/** Words in lines of so many letters. What is longer than a line stays whole and has one for itself. */
export function inLines(words: Line, letters: number): readonly Line[] {
  const lines: Word[][] = [];
  for (const one of words) {
    const last = lines.at(-1);
    if (last && lettersOf([...last, one]) <= letters) last.push(one);
    else lines.push([one]);
  }
  return lines;
}
const wordsOf = (text: string): Line => text.split(' ').map((word) => ({ word }));

/** What a flight brought in itself, under its bar. If most of the delay in question began there, it says that first. */
function noteOf(one: Flight, origin?: Origin): Line {
  if (one.handed === null) return wordsOf(one.turnedAway ? 'had to land somewhere else first, no reason is kept' : 'no reason is kept under 15 min');
  const fresh = newMinutes(one);
  if (!fresh.length) return wordsOf('nothing new');
  return [...wordsOf(`${beginWords(origin, one) || 'new'}:`), ...fresh.flatMap(({ reason, minutes }, i) => {
    const [first, ...rest] = shortWords[reason].split(' ');
    return [{ word: first!, reason }, ...rest.map((word) => ({ word })), { word: `${span(minutes)}${i < fresh.length - 1 ? ',' : ''}` }];
  })];
}

/** The rows of one day, for a card so many letters wide. If one row has no room for its cities beside the time and the delay, all of them get a line for that. */
export function rowsOf(chain: readonly Flight[], width: number, origin?: Origin) {
  const long = width - LEFT - RIGHT, heads = chain.map((one) => ({ one, when: `${one.weekday && `${one.weekday} `}${one.planned}`, late: lateWords(one.late), way: `${nameOf(one.from)} → ${nameOf(one.to)}` }));
  const taken = ({ when, late }: (typeof heads)[number]) => (when.length + late.length + 2) * BOLD;
  const beside = heads.every((head) => taken(head) + head.way.length * WIDE <= long), together = heads.every((head) => taken(head) <= long);
  return heads.map((head) => {
    const { one, when, late, way } = head, ways = beside ? [] : inLines(wordsOf(way), long / WIDE), notes = inLines(noteOf(one, origin), long / (WIDE * SMALL));
    // where a line, the bar and the words under it stand, from the top of the row
    const at = (line: number) => 1.35 * (line + 1), lines = (together ? 1 : 2) + ways.length, bar = at(lines - 1) + 0.85, under = (line: number) => bar + 1.55 + 1.15 * line;
    return { one, when, late, way: beside ? way : undefined, together, lateAt: at(together ? 0 : 1), ways: ways.map((line, i) => ({ line, at: at(i + lines - ways.length) })), bar, notes: notes.map((line, i) => ({ line, at: under(i) })), height: under(notes.length - 1) + 0.95 };
  });
}
export type PlaneRow = ReturnType<typeof rowsOf>[number];

/** What stands between two rows: how many minutes of the second one came with the plane, as its airline says. */
export const passedOn = (after: Flight, width: number): readonly Line[] => inLines([{ word: span(after.handed!) }, ...wordsOf('came with the plane')], (width - LEFT) / (WIDE * SMALL));
