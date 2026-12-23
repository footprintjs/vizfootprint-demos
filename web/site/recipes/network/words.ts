/** What the page says about a step and about the map. Plain text, made from the record alone. */
import type { CommitView } from 'vizfootprint/ui';
import { held, type Walk } from '../../network-page/steps';
import { lines, things } from './shop';
import { inside, views } from './session';

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const lineName = (key: unknown) => {
  const { from, to } = lines.find(({ line }) => line === key)!;
  return `${from} → ${to}`;
};

/** The two ways a line of step 4 is supplied, as the legend says them. */
export const ways = { pipe: 'By pipe', hand: 'Carried by hand' } as const;

type Told = Pick<CommitView, 'viewId' | 'kind' | 'field' | 'value'>;

/** One step of the history. `before` is the step before it on the same layer. */
export function stepWords(step: Told, before?: Told): string {
  // to let go of a thing is to pick its department again, which is open already
  if (step.viewId === inside.nodes && step.field === 'department' && before?.field === 'place' && things.some(({ thing, department }) => thing === before.value && department === step.value)) return `Let go of ${before.value}`;
  if (step.viewId === inside.nodes) return step.value === null ? 'Went to all departments' : step.field === 'department' ? `Opened ${step.value}` : `Picked ${step.value}`;
  if (step.viewId === inside.edges) return step.value === null ? 'Let go of the kind' : `Picked the lines “${ways[step.value as keyof typeof ways]}”`;
  if (step.value === null) return step.viewId === views.edges ? 'Let go of the lines' : step.viewId === views.nodes ? 'Let go of the pick' : 'Let go of everything';
  const { picked, walk } = held([step], step.viewId);
  if (walk?.derivation === 'upstream') return `What leads to ${walk.seed}`;
  if (walk?.derivation === 'downstream') return `What ${walk.seed} reaches`;
  if (walk) return `Around ${walk.seed}`;
  const what = step.viewId === views.edges ? 'line' : 'thing';
  if (picked.length !== 1) return `Picked ${count(picked.length, what)}`;
  return `Picked ${what === 'line' ? lineName(picked[0]) : String(picked[0])}`;
}

/** The things a walk found, without the one it began at, in the order of the table. */
export const reachedBy = ({ seed, ids }: Walk): readonly string[] =>
  things.map(({ thing }) => thing).filter((thing) => thing !== seed && ids.includes(thing));

export function walkWords(walk: Walk): string {
  const n = reachedBy(walk).length;
  if (walk.derivation === 'upstream') return n ? `${count(n, 'thing')} ${n === 1 ? 'leads' : 'lead'} to ${walk.seed}.` : `Nothing leads to ${walk.seed}. The supply starts there.`;
  return n ? `${walk.seed} reaches ${count(n, 'thing')}.` : `${walk.seed} reaches nothing. The supply ends there.`;
}

/** What is picked by hand on the map. */
export function pickWords(pickedThings: readonly unknown[], pickedLines: readonly unknown[]): string {
  const names = [...pickedThings.map(String), ...pickedLines.map(lineName)];
  if (!names.length) return 'Nothing is picked.';
  return `Picked: ${names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ')}.`;
}

/** All a box of step 4 says by itself. */
export const boxWords = ({ place, state, open_faults: n }: { readonly place: string; readonly state: string; readonly open_faults: number }) => `${place}, ${state}, ${count(n, 'open fault')}`;

/** The title of the list of faults. */
export const faultWords = (n: number, where: string | undefined) => `${n === 0 ? 'No open fault' : count(n, 'open fault')}${where ? `: ${where}` : ''}`;

/** Where a person is in step 4, and what is picked there. */
export function insideWords(department: string | undefined, pickedThing: unknown, kind: unknown): string {
  return [
    department ? `Open: ${department}.` : 'All departments.', pickedThing !== undefined && `Picked: ${String(pickedThing)}.`,
    kind !== undefined && `Lines picked: ${ways[kind as keyof typeof ways]}.`,
  ].filter(Boolean).join(' ');
}
