/** What npm installed, as tables: the packages, what needs what, and the places on the map. */
import install from '../../../data/npm/axios.json';
import { holdersOf, type Need } from './holds';

export type Package = {
  readonly name: string;
  readonly version: string;
  /** The day this version was published, as `2024-12-19`. */
  readonly published: string;
  readonly year: string;
  /** Unpacked. Null when the registry does not say. */
  readonly bytes: number | null;
  readonly files: number | null;
  readonly license: string | null;
};
/** A row of the map: a package, or a box with a package and all that is only there because of it. */
export type Place = {
  /** The key. A box is named by its package and by how many come along, as `form-data +19`. */
  readonly place: string;
  readonly package: string;
  /** How many more are in it, as `+19`. */
  readonly more: string | null;
  readonly size: string;
  /** In bytes, of all that is in it. Null when none of it says its size. */
  readonly bytes: number | null;
} & Readonly<Record<(typeof LEVELS)[number], string | null>>;

/** The columns that say what a place is inside of, outermost first. */
export const LEVELS = ['inside', 'deeper', 'deeper still', 'deepest'] as const;

export const { asked: FIRST, retrievedAt } = install;
export const packages: readonly Package[] = install.packages.map((one) => ({ ...one, year: one.published.slice(0, 4) }));
const pairs = install.needs as unknown as readonly Need[];
export const needs = pairs.map(([from, to], at) => ({ need: at + 1, from, to }));
export const holders = holdersOf(FIRST, pairs);

export const packageOf = (name: string): Package => packages.find((one) => one.name === name)!;
/** What this package holds, without itself. */
export const heldBy = (name: string): readonly string[] => (name === FIRST ? packages.map((one) => one.name).filter((one) => one !== FIRST) : packages.map((one) => one.name).filter((one) => holders.get(one)!.includes(name)));
export const neededBy = (name: string): readonly string[] => pairs.filter(([, to]) => to === name).map(([from]) => from);
export const needsOf = (name: string): readonly string[] => pairs.filter(([from]) => from === name).map(([, to]) => to);

/** The box of a package that holds others is named by it, and by how many come along. */
export const boxOf = (name: string): string => `${name} +${heldBy(name).length}`;
/** The package a box is named by. No box is the first map, and that is the whole install. */
export const packageIn = (box: string | undefined): string => (box === undefined ? FIRST : places.find(({ place }) => place === box)!.package);
/** The boxes a package stands in, outermost first. One that holds others stands in its own box, beside them. */
export const boxesOf = (name: string): readonly string[] => [...holders.get(name)!, ...(name !== FIRST && heldBy(name).length ? [name] : [])].map(boxOf);

/** The room some packages take, and how many of them do not say it. */
export function roomOf(names: readonly string[]): { readonly bytes: number; readonly unsaid: number } {
  const said = names.map((name) => packageOf(name).bytes);
  return { bytes: said.reduce<number>((sum, one) => sum + (one ?? 0), 0), unsaid: said.filter((one) => one === null).length };
}
export const kb = (bytes: number): string => `${(bytes / 1000).toLocaleString('en', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} KB`;

/** The room of several packages in words. Where one of them does not say its size, the sum is the least it can be. */
export function roomWords(names: readonly string[]): string {
  const { bytes, unsaid } = roomOf(names);
  return `${kb(bytes)} ${unsaid ? 'or more' : 'together'}`;
}

const at = (path: readonly string[]) => Object.fromEntries(LEVELS.map((level, i) => [level, path[i] ?? null])) as Pick<Place, (typeof LEVELS)[number]>;
export const places: readonly Place[] = packages.flatMap(({ name, bytes }) => {
  const path = boxesOf(name), box = path.at(-1);
  const one: Place = { place: name, package: name, more: null, size: bytes === null ? 'size not stated' : kb(bytes), bytes, ...at(path) };
  if (box !== boxOf(name)) return [one];
  const inside = [name, ...heldBy(name)];
  return [{ place: box, package: name, more: `+${inside.length - 1}`, size: roomWords(inside), bytes: roomOf(inside).bytes, ...at(path) }, one];
});
