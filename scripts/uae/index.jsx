import { Component } from 'react';
import { createRoot } from 'react-dom/client';
import { useSessionView } from 'vizfootprint-ui';
import { DashboardContextProvider } from 'vizfootprint-ui/context';
import 'vizfootprint-ui/styles.css';
import { Directory } from './Directory.jsx';
import { Graduates } from './Graduates.jsx';
import { openExplorer } from './session.mjs';
import './style.css';

function Problem() {
  return <p role="alert">This view could not be loaded. Reload the page or <a href="../">return to UAE Education</a>.</p>;
}

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <Problem /> : this.props.children; }
}

const directoryCharts = ['regions', 'listings'];
const graduateCharts = ['annual', 'groups', 'details'];

function Sheet({ model, charts, children }) {
  const { cursor } = useSessionView(model.view);
  return <DashboardContextProvider context={model.context} cursor={cursor}
    dataVersion={model.dataVersion} expectedCharts={charts}>{children}</DashboardContextProvider>;
}

function Explorer({ model }) {
  return <div className="vzf" data-theme="light">
    <header>
      <nav aria-label="Explore education">
        <a href="../">← UAE Education</a>
        <a href="#directory">Map</a>
        <a href="#graduates">Graduates</a>
      </nav>
      <h1>Education in the Emirates</h1>
      <p>Explore the higher education directory, then compare fields of study across five graduating classes.</p>
    </header>
    <Sheet model={model.map} charts={directoryCharts}>
      <Directory model={model.map} />
    </Sheet>
    <Sheet model={model.trend} charts={graduateCharts}>
      <Graduates model={model.trend} />
    </Sheet>
  </div>;
}

const root = createRoot(document.getElementById('explore'));
async function start() {
  try {
    const model = await openExplorer();
    root.render(<Boundary><Explorer model={model} /></Boundary>);
    window.addEventListener('pagehide', event => {
      if (!event.persisted) { root.unmount(); model.close(); }
    });
  } catch { root.render(<Problem />); }
}

void start();
