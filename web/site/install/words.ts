/** What the page says, made from the tables and the record. */
import type { CommitView } from 'vizfootprint/ui';
import { boxesOf, FIRST, heldBy, holders, kb, LEVELS, neededBy, needsOf, packageIn, packageOf, packages, roomWords, type Package } from './packages';
import { map, YEARS } from './session';

const isLevel = (field: unknown): boolean => (LEVELS as readonly unknown[]).includes(field);
const listed = (names: readonly string[]): string => names.join(', ').replace(/, ([^,]*)$/, ' and $1');

type Told = Pick<CommitView, 'viewId' | 'field' | 'value'>;
/** One step of the history. `before` is the step before it in the same chart. */
export function stepWords({ viewId, field, value }: Told, before?: Told): string {
  if (viewId === YEARS) return value === null ? 'Let go of the year' : `Lit what is from ${String(value)}`;
  // to let go of a package is to pick its box again, which is open already. On the first map there is no box, so it is to pick nothing
  const left = before?.field === 'place' && before.value !== null ? String(before.value) : undefined;
  if (left !== undefined && (boxesOf(left).at(-1) ?? null) === value) return `Let go of ${left}`;
  if (viewId !== map.nodes || value === null) return 'Went to the first map';
  return `${isLevel(field) ? 'Opened' : 'Picked'} ${String(value)}`;
}

export const dayWords = (day: string): string => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const sizeWords = ({ bytes, files }: Package): string => (bytes === null ? 'the registry does not say its size' : `${kb(bytes)}${files === null ? '' : ` in ${files} files`}`);

/** The shortest way from the package you asked for to this one, along what needs what. */
export function wayTo(name: string): readonly string[] {
  const before = new Map<string, string | undefined>([[FIRST, undefined]]);
  for (const [one] of before) for (const next of needsOf(one)) if (!before.has(next)) before.set(next, one);
  const way: string[] = [];
  for (let at: string | undefined = name; at !== undefined; at = before.get(at)) way.unshift(at);
  return way;
}
/** `axios needs form-data, which needs hasown.` */
export const wayWords = (name: string): string => {
  const [first, second, ...more] = wayTo(name);
  return `${first} needs ${second}${more.map((one) => `, which needs ${one}`).join('')}.`;
};
const others = (name: string): string => {
  const rest = neededBy(name).length - 1;
  return rest ? `${rest} other${rest === 1 ? '' : 's'} here need${rest === 1 ? 's' : ''} it too.` : 'Nothing else here needs it.';
};

/** Why a package is there: the ones it would not have come without. */
const because = (name: string): string => {
  const by = holders.get(name)!;
  if (!by.length) return name === FIRST ? 'It is the one you asked for.' : 'It comes even if you leave out any other one.';
  return `It is only here because of ${listed(by)}.`;
};
/** The line under the map: what is picked, or what is open. */
export function nowWords(picked: string | undefined, box: string | undefined): string {
  if (picked !== undefined) return `${picked}: ${sizeWords(packageOf(picked))}. ${because(picked)}`;
  const name = packageIn(box), held = heldBy(name);
  return `${name} and ${held.length} more: ${roomWords([name, ...held])}. ${box === undefined ? 'Press a box to see what is in it.' : held.length === 1 ? `The other one is only here because of ${name}.` : `The ${held.length} are only here because of ${name}.`}`;
}

/** Those that came along and state a size. Nobody knows about the others. */
const sized = packages.filter((one) => one.name !== FIRST && one.bytes !== null);
export const largest = (): Package => sized.reduce((a, b) => (b.bytes! > a.bytes! ? b : a));
export const oldest = (): Package => packages.reduce((a, b) => (b.published < a.published ? b : a));

export const answers = {
  why: (name: string) => `${wayWords(name)} ${others(name)}`,
  room: () => { const { name, bytes } = largest(); return `${name}, with ${kb(bytes!)}${sized.length < packages.length - 1 ? `, of the ${sized.length} that state a size` : ''}. ${wayWords(name)}`; },
  oldest: () => { const { name, published } = oldest(); return `${name}, from ${dayWords(published)}. ${wayWords(name)}`; },
} as const;

/** What stands on the card of one package. */
export function facts(name: string): readonly (readonly [what: string, is: string])[] {
  const one = packageOf(name), held = heldBy(name), by = neededBy(name), uses = needsOf(name);
  return [
    ['Version', `${one.version}, from ${dayWords(one.published)}`],
    ['Size', one.bytes === null ? 'not stated' : sizeWords(one)],
    ['Needed by', by.length ? listed(by) : 'you: it is the one you asked for'],
    ['Needs', uses.length ? listed(uses) : 'nothing'],
    ...(held.length ? [['Without it', `${held.length} more would not come`] as const] : []),
  ];
}
