import { ranking } from './ranking.js';
import { useReducer, useState } from 'react';
import type { FitColumn } from 'vizfootprint/def';
import { recommendChart } from 'vizfootprint/dashboard-charts';
import { AskIntent } from './AskIntent.js';
import { Preview } from './Preview.js';
import './intent.css';

const goals = { trend: 'Trend', compare: 'Compare', distribution: 'Distribution' };
export type Goal = keyof typeof goals;
export type Inputs = {
  title: string;
  revision: string;
  measure: string;
  categoryLabel: string;
  period: 'week' | 'year';
  series: readonly { time: string; value: number }[];
  categories: readonly { category: string; value: number }[];
  note?: string;
};

function stats(values: readonly (string | number)[]) {
  return { cardinality: new Set(values).size, nonMissing: values.length, rows: values.length };
}

function suggest({ series, categories, measure, categoryLabel }: Inputs, intent: Goal, scatter: boolean) {
  const trend = intent === 'trend';
  const values = (trend ? series : categories).map(row => row.value);
  const keys = trend ? series.map(row => row.time) : categories.map(row => row.category);
  if (values.length < 2) return { ok: false, reason: trend
    ? 'A trend needs at least two periods with reported values.'
    : 'Select at least two categories to compare their values or see the distribution.' } as const;
  if (!values.every(Number.isFinite) || keys.some(key => !key.trim()) || new Set(keys).size !== keys.length) {
    return { ok: false, reason: 'Each label needs one reported value.' } as const;
  }
  const shown = intent === 'compare' ? ranking(categories).bars : undefined;
  const columns: FitColumn[] = [{ name: 'value', type: 'number', role: 'measure', label: measure, ...stats(shown?.map(row => row.value) ?? values) }];
  if (trend) columns.unshift({ name: 'time', type: 'date', ...stats(keys) });
  if (intent === 'compare') columns.unshift({
    name: 'category', type: 'string', role: 'dimension', label: categoryLabel, ...stats(shown!.map(row => row.category)),
  });
  return recommendChart({
    intent, columns, available: ['line', 'scatter', 'bar', 'histogram'],
    prefer: scatter && trend ? choices => choices.includes('scatter') ? 'scatter' : undefined : undefined,
  });
}

export default function ChartIntent(data: Inputs) {
  const [intent, setIntent] = useState<Goal>('trend');
  const [scatter, preferScatter] = useState(false);
  // Selecting the current goal again also supersedes any pending suggestion.
  const [edits, markEdit] = useReducer((n: number) => n + 1, 0);
  const choice = suggest(data, intent, scatter);
  return <section className="chart-intent" aria-label="Chart suggestion" data-intent={intent}>
    <div className="intent-controls">
      <div><h3>Chart suggestion</h3><span>{data.title}</span></div>
      <div role="group" aria-label="Analysis goal" className="intent-goals">
        {(Object.keys(goals) as Goal[]).map(goal => <button type="button" key={goal}
          aria-pressed={goal === intent} onClick={() => { markEdit(); setIntent(goal); }}>{goals[goal]}</button>)}
      </div>
      <label>Trend chart
        <select value={scatter ? 'scatter' : 'auto'} onChange={event => { markEdit(); preferScatter(event.target.value === 'scatter'); }}>
          <option value="auto">Automatic</option>
          <option value="scatter">Prefer scatter</option>
        </select>
      </label>
      {data.note && <p>{data.note}</p>}
      <AskIntent key={data.revision} data={data} intent={intent} edits={edits} choose={setIntent} />
    </div>
    {choice.ok ? <Preview data={data} choice={choice} /> : <p role="status">{choice.reason}</p>}
  </section>;
}
