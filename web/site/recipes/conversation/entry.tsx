import { createRoot } from 'react-dom/client';
import { lazy, Suspense, useState } from 'react';
import { addResult, createConversationDashboard, prepareConversationResult, type ConversationPanel,
  type ResolveConversationResult } from 'vizfootprint/conversation';
import { answers as observations } from './readings.js';
import 'vizfootprint/ui/styles.css';
import './style.css';

const Story = lazy(() => import('./story.js'));
const answers = observations.map(row => prepareConversationResult(row));
const Grid = lazy(async () => ({
  default: (await import('vizfootprint/studio/conversation')).ConversationDashboard,
}));

function Investigation() {
  const [dashboard, change] = useState(() => answers.slice(0, 2).reduce(addResult, createConversationDashboard('departures')));
  const [turn, next] = useState(2);
  const [pins, save] = useState<readonly ConversationPanel[]>([]);
  const [story, openStory] = useState(false);
  const [denied, revoke] = useState<string>();
  const [action, setAction] = useState('Two results received');
  const resolve: ResolveConversationResult = ref => answers.find(answer =>
    answer.resultId !== denied && answer.conversation === ref.conversation &&
    answer.resultId === ref.resultId && answer.revision === ref.revision);

  const incoming = answers[turn];
  return <>
    <p className="eyebrow">Conversation Dashboard · Terminal A · Beta</p>
    <h1>Where does the queue build up?</h1>
    <p className="intro">Each question adds a chart from the same 18 simulated airport visits. Save finding adds the highest value in a chart to your Story. For wait intervals, it saves the most frequent one. Withdraw access to the desk summary to see how a missing source affects your Story.</p>
    <div className="controls">
      {!story && incoming && <button className="primary" onClick={() => {
        change(addResult(dashboard, incoming));
        next(turn + 1);
        setAction('Received result ' + (turn + 1));
      }}>Next · {incoming.title}</button>}
      {!story && <button onClick={() => {
        const replay = addResult(dashboard, answers[turn - 1]!);
        change(replay);
        setAction(replay === dashboard ? 'Duplicate ignored' : 'Result updated');
      }}>Replay last result</button>}
      <button disabled={!pins.length} onClick={() => openStory(!story)}>
        {story ? 'Back to charts' : 'Open Story (' + pins.length + ')'}
      </button>
      <button onClick={() => {
        revoke(denied ? undefined : 'desks');
        setAction(denied ? 'Access restored' : 'Desk summary access withdrawn');
      }}>{denied ? 'Restore desk summary access' : 'Withdraw desk summary access'}</button>
    </div>
    <div className="count"><b>{dashboard.panels.length} charts</b><span role="status">{action}</span></div>
    <Suspense fallback={<p>Loading charts…</p>}>
      {story ? <Story state={dashboard} pins={pins} resolve={resolve} /> :
        <Grid conversation="departures" state={dashboard} resolve={resolve} onChange={change}
          onSelect={view => setAction('Interaction on ' + view.title)}
          onSave={(_, panel) => {
            const updated = [...pins.filter(p => p.snapshot !== panel.snapshot), panel];
            save(updated);
            setAction('Saved to Story · ' + updated.length);
          }} />}
    </Suspense>
  </>;
}

createRoot(document.getElementById('root')!).render(<Investigation />);
