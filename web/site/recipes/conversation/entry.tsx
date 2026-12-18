import { createRoot } from 'react-dom/client';
import { lazy, Suspense, useState } from 'react';
import { addResult, createConversationDashboard, readPanel, type ConversationPanel,
  type ResolveConversationResult } from 'vizfootprint/conversation';
import { answers } from './readings.js';
import 'vizfootprint/ui/styles.css';
import './style.css';

const Grid = lazy(async () => ({
  default: (await import('vizfootprint/studio/conversation')).ConversationDashboard,
}));

function Investigation() {
  const [dashboard, change] = useState(() => answers.slice(0, 2).reduce(addResult, createConversationDashboard('departures')));
  const [turn, next] = useState(2);
  const [pin, save] = useState<ConversationPanel>();
  const [denied, revoke] = useState<string>();
  const [action, setAction] = useState('Two results received');
  const resolve: ResolveConversationResult = ref => answers.find(answer =>
    answer.resultId !== denied && answer.conversation === ref.conversation &&
    answer.resultId === ref.resultId && answer.revision === ref.revision);
  const finding = pin && readPanel(pin, resolve);
  const incoming = answers[turn];
  return <>
    <p className="eyebrow">Conversation Dashboard · Terminal A · Beta</p>
    <h1>Where does the queue build up?</h1>
    <p className="intro">Each question adds a chart from the same 18 simulated airport visits. Save a finding, then withdraw access to see what happens when its source expires.</p>
    <div className="controls">
      {incoming && <button className="primary" onClick={() => {
        change(addResult(dashboard, incoming));
        next(turn + 1);
        setAction('Received result ' + (turn + 1));
      }}>Next · {incoming.title}</button>}
      <button onClick={() => {
        change(addResult(dashboard, answers[turn - 1]!));
        setAction('Duplicate ignored');
      }}>Replay last result</button>
      <button onClick={() => {
        revoke(denied ? undefined : 'desks');
        setAction(denied ? 'Access restored' : 'Desk access withdrawn');
      }}>{denied ? 'Restore desk access' : 'Withdraw desk access'}</button>
    </div>
    <div className="count"><b>{dashboard.panels.length} charts</b><span role="status">{action}</span></div>
    {pin && <aside><strong>Saved finding</strong>
      {finding ? <span>{finding.title} · Revision {pin.revision} · {finding.rows.length} values</span> : <span>Result unavailable</span>}
    </aside>}
    <Suspense fallback={<p>Loading charts…</p>}>
      <Grid state={dashboard} resolve={resolve} onChange={change}
        onSelect={view => setAction('Interaction on ' + view.title)}
        onSave={(_, panel) => save(panel)} />
    </Suspense>
  </>;
}

createRoot(document.getElementById('root')!).render(<Investigation />);
