/** What the page says about a step and about the map. Plain text, made from the record alone. */
import type { CommitView } from 'vizfootprint/ui';
import { lines, things } from './shop';
import { held, views, type Walk } from './session';

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const lineName = (key: unknown) => {
  const { from, to } = lines.find(({ line }) => line === key)!;
  return `${from} → ${to}`;
};

/** One step of the history. */
export function stepWords(step: Pick<CommitView, 'viewId' | 'kind' | 'field' | 'value'>): string {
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
