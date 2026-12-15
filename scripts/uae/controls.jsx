import { useLayoutEffect, useRef, useState } from 'react';
import { useSessionView } from 'vizfootprint-ui';

export const fmt = n => n.toLocaleString('en-US');

export function Measured({ children }) {
  const ref = useRef();
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, []);
  return <div ref={ref} className="measured">{width > 0 && children(width)}</div>;
}

export function useNotice(view) {
  const [notice, set] = useState(null);
  const state = useSessionView(view);
  async function run(operation) {
    set(null);
    try {
      const result = await operation();
      if (result && !result.ok) set({ state, text: result.sentence });
    } catch { set({ state, text: 'Could not apply this change. Try again.' }); }
  }
  return { state, run, message: notice?.state === state ? <p role="alert">{notice.text}</p> : null };
}

export function History({ view, state, run, name }) {
  const at = state.activePathIds.indexOf(state.cursor) + 1;
  const count = state.activePathIds.length;
  return <div className="history" role="group" aria-label={name + ' history'}>
    <button disabled={at <= 1} onClick={() => run(() => view.stepBack())}>Back</button>
    <output>Step {at} of {count}</output>
    <button disabled={at >= count} onClick={() => run(() => view.stepForward())}>Forward</button>
  </div>;
}
