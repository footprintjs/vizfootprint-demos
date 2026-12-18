import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import type { Goal, Inputs } from './ChartIntent.js';

type Props = {
  data: Pick<Inputs, 'title' | 'measure' | 'categoryLabel'>;
  intent: Goal;
  edits: number;
  choose: (goal: Goal) => void;
};

export function AskIntent({ data, intent, edits, choose }: Props) {
  const pending = useRef<AbortController>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  // A manual change supersedes an in-flight question. Data revisions remount this form.
  useLayoutEffect(() => {
    setBusy(false);
    setNotice('');
    return () => pending.current?.abort();
  }, [edits]);
  if (typeof location === 'undefined' || location.hostname !== '127.0.0.1' ||
      document.querySelector<HTMLMetaElement>('meta[name="chart-intent-model"]')?.content !== 'claude-haiku-4-5') return null;

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const question = String(new FormData(form).get('question')).trim();
    if (!question || busy) return;
    const { title, measure, categoryLabel } = data;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/chart-intent', {
        method: 'POST', mode: 'same-origin', credentials: 'omit', redirect: 'error', cache: 'no-store',
        headers: { 'content-type': 'application/json', 'x-cdc-analyst': '1' },
        body: JSON.stringify({ question, title, measure, categoryLabel, previous: intent }),
        signal: controller.signal,
      });
      if (!response.ok) throw Error();
      const answer = await response.json();
      if (controller.signal.aborted) return;
      const next = answer.intent;
      if (next === 'trend' || next === 'compare' || next === 'distribution') {
        choose(next);
        setNotice('Claude Haiku chose ' + next + '.');
        form.reset();
      } else {
        setNotice('No matching goal. Try asking about change over time, a comparison or a distribution.');
      }
    } catch {
      if (!controller.signal.aborted) setNotice('Claude Haiku is unavailable. Choose a goal above or try again.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <form className="intent-ask" onSubmit={ask}>
    <label>Ask Claude Haiku
      <input name="question" maxLength={1000} required pattern=".*\S.*" readOnly={busy}
        placeholder="How has this changed over time?" />
    </label>
    <p>Your account pays for each request. Only your question, labels and current goal go to Anthropic.</p>
    <button type="submit" disabled={busy}>Suggest chart</button>
    <span role="status">{busy ? 'Asking Claude Haiku…' : notice}</span>
  </form>;
}
