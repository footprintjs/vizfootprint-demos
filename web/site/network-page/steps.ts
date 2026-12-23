/** What a step holds, and which steps a person sees. */
import type { CommitView, SessionViewState } from 'vizfootprint/ui';
import { timeTravelOf } from 'vizfootprint/ui/history';
import { selectionForView } from 'vizfootprint/ui/binding';

/** The history as these pages show it. What a page counted before it opened is no step of a person. */
export const travelOf = (state: SessionViewState) => timeTravelOf(state, { skip: ({ family }) => family === 'analysis' });

/** The step before this one that spoke of the same layer, on the way to it. */
export function stepBefore(commits: readonly CommitView[], step: CommitView): CommitView | undefined {
  const parentOf = ({ parent }: CommitView) => commits.find(({ id }) => id === parent);
  let before = parentOf(step);
  while (before && before.viewId !== step.viewId) before = parentOf(before);
  return before;
}

export interface Walk {
  readonly seed: string;
  readonly derivation: string;
  readonly ids: readonly string[];
}
/** What a selection holds on one layer: keys picked by hand, or a walk. */
export function held(selections: SessionViewState['selections'], address: string): { readonly picked: readonly unknown[]; readonly walk?: Walk } {
  const now = selections.find(({ viewId }) => viewId === address);
  if (!now || now.value === null) return { picked: [] };
  if (now.kind === 'neighbourhood') return { picked: [], walk: now.value as Walk };
  return { picked: now.kind === 'match' ? (now.value as { values: readonly unknown[] }).values : [now.value] };
}

/** The two layers of one map, by address. */
export interface MapViews {
  readonly nodes: string;
  readonly edges: string;
}
/** The two selections of a map as a chart of the library, or a drawing of your own, takes them. */
export const selectionsFor = ({ selections, links, cleared }: SessionViewState, { nodes, edges }: MapViews) => ({
  selection: selectionForView(selections, nodes, 'intersect', links, cleared),
  edgeSelection: selectionForView(selections, edges, 'intersect', links, cleared),
});
