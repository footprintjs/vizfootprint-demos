import { useEffect, useState } from 'react';
import { buildDashboard } from 'vizfootprint/def';
import { createSessionView, sessionSource, useSessionView, type SessionView } from 'vizfootprint/ui';

// Each independent example owns its stable keys. Samples and bounds stay in the live feed.
export function useExampleView(name: string, rows: readonly { id: string }[]) {
  const [view] = useState(() => {
    const app = buildDashboard({
      data: { items: { key: 'id', rows: rows.map(({ id }) => ({ id })) } },
      actors: { [name]: { actor: 'user' } },
    });
    return createSessionView(sessionSource(app.createSession()), { as: 'user' });
  });
  useEffect(() => () => view.dispose(), [view]);
  return view;
}
export function History({ view }: { view: SessionView }) {
  const state = useSessionView(view);
  const position = state.commits.findIndex((c) => c.id === state.cursor) + 1;
  const current = state.commits[position - 1];
  return (
    <div className="nav">
      <button onClick={() => view.stepBack()} disabled={!current?.parent}>
        Back
      </button>
      <b aria-live="polite">
        Step {position} of {state.commits.length}
      </b>
      <button onClick={() => view.stepForward()} disabled={!state.commits.some((c) => c.parent === current?.id)}>
        Forward
      </button>
    </div>
  );
}
