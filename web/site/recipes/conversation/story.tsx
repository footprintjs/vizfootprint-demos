import { inspectPanel, type ConversationPanel, type ConversationState, type ConversationView,
  type ResolveConversationResult } from 'vizfootprint/conversation';
import { ConversationFigure } from 'vizfootprint/studio/conversation';
import { WorkspaceArticle, type WorkspaceCitation, type WorkspaceFigure } from 'vizfootprint/studio/workspace';
import type { RenderSelection, SelectionClauseView } from 'vizfootprint/ui';

// Store the address only. Recreate the caption from the reauthorized revision on reopen.
function citation(pin: ConversationPanel): WorkspaceCitation {
  return { sheetId: pin.conversation, chartId: pin.id, commitId: pin.resultId,
    revision: String(pin.revision), sourceVersion: pin.snapshot };
}

function emphasis(view: ConversationView, index: number): RenderSelection {
  const [x, y] = view.fields as readonly [string, string];
  const row = view.rows[index]!;
  const bin = view.bins?.[index];
  const clause: SelectionClauseView = bin
    ? { field: x, kind: 'interval', value: [bin.x0, index === view.bins!.length - 1 ? bin.x1 : { exclusive: bin.x1 }],
        predicate: r => Number(r[x]) >= Number(bin.x0) && (Number(r[x]) < Number(bin.x1) ||
          (index === view.bins!.length - 1 && r[x] === bin.x1)) }
    : view.intent === 'compare'
      ? { field: x, kind: 'point', value: row[x], predicate: r => r[x] === row[x] }
      : view.intent === 'trend'
        ? { field: x, kind: 'interval', value: [row[x], row[x]], predicate: r => r[x] === row[x] }
        : { field: x + ' × ' + y, fields: [x, y], kind: 'cell',
            value: view.intent === 'matrix' ? [row[x], row[y]] : [[row[x], row[x]], [row[y], row[y]]],
            predicate: r => r[x] === row[x] && r[y] === row[y] };
  // A scatter's own range paints a brush. An external citation dims every
  // unrelated point, including when the cited range has zero width.
  const source = view.intent === 'relationship' ? 'story:' + view.id : view.id;
  return { selfClauseId: view.id, resolve: 'intersect', clauses: new Map([[source, clause]]) };
}

function finding(pin: ConversationPanel, state: ConversationState, resolve: ResolveConversationResult) {
  const result = inspectPanel(state, pin, resolve);
  if (!('view' in result)) return;
  const { view } = result;
  const [x, y] = view.fields;
  const measure = view.fields.at(-1)!;
  const values = view.bins?.map(bin => bin.count) ?? view.rows.map(row => Number(row[measure]));
  const maximum = Math.max(...values);
  const index = values.indexOf(maximum);
  const bin = view.bins?.[index];
  const row = view.rows[index]!;
  const phrase = bin ? `${bin.x0}–${bin.x1} min` : view.intent === 'matrix' ? `${row[x!]} · ${row[y!]}`
    : view.intent === 'relationship' ? `${row[x!]} people in line` : String(row[x!]);
  const unit = bin ? 'visits' : view.unit;
  const caption = bin ? 'Most frequent wait interval' : view.statistic + ' wait';
  const text = bin ? `The ${phrase} interval contained ${maximum} visits.` :
    `At ${phrase}, the ${caption.toLowerCase()} reached ${maximum} ${unit}.`;
  const figure: WorkspaceFigure = {
    citation: citation(pin), label: view.title, phrase, value: maximum, measure: caption, unit,
    period: view.window, filters: view.scope + (result.status === 'historical' ? ' · Historical' : '') + ' · Revision ' + pin.revision,
    render: lit => <ConversationFigure view={view} emphasis={lit ? emphasis(view, index) : undefined} />,
  };
  return { figure, text };
}

export default function Story({ pins, state, resolve }: {
  pins: readonly ConversationPanel[]; state: ConversationState; resolve: ResolveConversationResult;
}) {
  const slides = pins.map(pin => ({
    id: pin.snapshot,
    text: finding(pin, state, resolve)?.text ?? 'Result unavailable',
    citations: [citation(pin)],
  }));
  return <section className="vzf notebook" aria-label="Saved findings">
    <h2>Wait times at Terminal A</h2>
    <p>Focus a phrase to locate the observation on its saved chart.</p>
    <WorkspaceArticle slides={slides} resolve={ref => {
      const pin = pins.find(p => p.snapshot === ref.sourceVersion);
      return pin && finding(pin, state, resolve)?.figure;
    }} />
  </section>;
}
