import type { WorkspaceSheetAssistant } from 'vizfootprint-studio/workspace';
import type { DashboardSnapshot } from 'vizfootprint-ui/context';
import { retain, showRegion, showArea } from './picture.js';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { SessionView } from 'vizfootprint-ui';
import type { VizToolsPort } from 'vizfootprint/agent';
import type { MapStore } from './map.js';
import { runner, sdks, type Sdk, type Offer } from './port.js';
import { areaCharts, companions, isArea } from './compare.js';
import './framework.css';

const known = (value: string | null): value is Sdk => !!value && Object.hasOwn(sdks, value);
export function initialSdk(): Sdk {
  const value = new URL(location.href).searchParams.get('sdk');
  return known(value) ? value : 'native';
}
const fmt = new Intl.NumberFormat('en-US');

function spotlight(name: string) {
  const nodes = document.querySelectorAll<SVGElement>('.vzf-cockpit-charts .vzf-map [data-region]');
  const matching = Array.from(nodes).filter(node => node.dataset.region === name && node.getClientRects().length);
  if (matching.length !== 1) return;
  const region = matching[0]!;
  region.setAttribute('data-sdk-point', '');
  return () => region.removeAttribute('data-sdk-point');
}

export function FrameworkBar({ assistant, onChat, port, store, view: desk, companion, onChart, sdk, onSdk }: {
  assistant?: WorkspaceSheetAssistant; onChat: () => void; sdk: Sdk; onSdk: (id: Sdk) => void;
  port: VizToolsPort; store: MapStore; view: SessionView; companion: string; onChart: (id: string) => void;
}) {
  const screen = useRef<DashboardSnapshot>();
  const baseline = useRef<Offer['context']>();
  const [pending, setPending] = useState<Offer>();
  const [last, setLast] = useState<{id: string; name: string}>();
  const [status, setStatus] = useState('');
  const [area, setArea] = useState<{ picture: NonNullable<Offer['picture']>; text: string }>();
  const reading = area?.picture.current() ? area : undefined;
  const [busy, setBusy] = useState(false);
  const inflight = useRef<AbortController>();
  const view = useSyncExternalStore(store.subscribe, store.current);
  const active = pending && (!pending.picture || pending.picture.current()) && pending.sdk === sdk && view && store.matches(pending.snapshot) ? pending : undefined;

  useEffect(() => () => inflight.current?.abort(), []);
  useEffect(() => !assistant && active && !active.leader.tied ? spotlight(active.leader.name) : undefined, [active, assistant]);

  function choose(next: Sdk) {
    if (next === sdk || busy) return;
    const url = new URL(location.href);
    url.searchParams.set('sdk', next);
    history.replaceState(history.state, '', url);
    setPending(undefined);
    setLast(undefined);
    setStatus('');
    assistant?.reset();
    screen.current = undefined;
    baseline.current = undefined;
    onSdk(next);
  }

  async function perform(offer?: Offer, cells = false) {
    if (busy || !view || inflight.current) return;
    const abort = inflight.current = new AbortController();
    setLast(undefined);
    setStatus('');
    setArea(undefined);
    setBusy(true);
    try {
      const picture = offer?.picture ?? assistant?.prepare(!!screen.current);
      const signal = picture ? AbortSignal.any([abort.signal, picture.signal]) : abort.signal;
      if (cells && picture) {
        const current = retain(picture, screen.current);
        const text = await showArea(picture, current);
        signal.throwIfAborted();
        if (!picture.current()) throw Error('The dashboard changed. Compare again.');
        screen.current = current;
        picture.acknowledge();
        setPending(undefined);
        setArea({ picture, text });
        return;
      }
      const bridge = runner(port, store, sdk, signal, picture);
      if (offer) {
        const id = await bridge.accept(offer);
        await desk.refresh();
        signal.throwIfAborted();
        const current = desk.getState();
        if (current.cursor !== id || !current.selections.some(row => row.viewId === 'map' && row.value === offer.leader.name))
          throw Error('No selection confirmed. Check the current view.');
        setLast({ id, name: offer.leader.name });
        setPending(undefined);
      } else {
        const result = await bridge.inspect(view, baseline.current);
        if (picture && !result.leader.tied) await showRegion(picture, result.leader);
        signal.throwIfAborted();
        if (store.matches(view)) {
          if (picture) {
            screen.current = retain(picture, screen.current);
            picture.acknowledge();
          }
          baseline.current = result.context;
          setPending(result);
        }
        else setStatus('The map changed. Compare again.');
      }
    } catch (e) {
      if (abort.signal.aborted) return;
      screen.current = undefined;
      setPending(undefined);
      setStatus(e instanceof Error && /^(The map changed|No reported|No selection|The dashboard)/.test(e.message)
        ? e.message : 'Could not confirm this action. Check the map and try again.');
    } finally {
      inflight.current = undefined;
      if (!abort.signal.aborted) setBusy(false);
    }
  }

  const lead = active?.leader;
  const canChoose = active && !active.snapshot.frame.readOnly && !active.selected && !active.leader.tied;
  return <section className="framework" aria-label="Compare dashboard frameworks">
    <div className="fw-top">
      <a className="fw-brand" href="../" aria-label="VizFootprint demos">
        <img width="23" height="30" src={new URL('../../footprint-logo.webp', import.meta.url).href} alt="" />
        <div><span>viz<b>footprint</b></span><small>CDC weekly reports</small></div>
      </a>
      <div role="group" aria-label="Tool framework" className="fw-tabs">
        {Object.entries(sdks).map(([id, label]) => <button key={id} type="button" disabled={busy}
          data-sdk={id} aria-pressed={sdk === id} onClick={() => known(id) && choose(id)}>{label}</button>)}
      </div>
      <div className="fw-picker">
        <button className="fw-chat" type="button" onClick={onChat}>Analyst</button>
        <select aria-label="Chart beside the map" value={companion} onChange={e => onChart(e.currentTarget.value)}>
          {assistant && <optgroup label="Area type comparisons">
            {areaCharts.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </optgroup>}
          {companions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <details><summary aria-label="How it works" title="How it works">?</summary>
        <div className="fw-info">
          <strong>{sdks[sdk]} · Guided example</strong>
          <p><a href="?example=counts" target="_blank" rel="noopener">Map examples</a> open separately to preserve this dashboard.</p>
          {!assistant && <p><a href="?workspace=1">Open dashboard sheets</a></p>}
          <p>The map and companion chart share a selection and timeline. On phones, swipe sideways to see the second chart.</p>
          <p>A script chooses the steps. AgentFootprintJS runs a scripted agent. Each other tab routes the same tool calls through its SDK. Compare map uses no model or key. For live questions, open Analyst in the local demo.</p>
          <ol><li><code>viz.whats_here</code> reads the current selections.</li>
            <li><code>desk.leading_region</code> compares the map’s coloured regions.</li>
            <li><code>viz.dispatch</code> applies a selection only after your approval.</li></ol>
          {assistant && <p>Cell counts include all reporting cells, even where no case count was supplied. Choose dots, bars or diamonds beside the map. The mean and median refer to the three area types. Most cells reads that chart directly and points to the leading area type.</p>}
          <p>Choose a disease bar to change the comparison. Switching SDKs keeps the same charts and history. Reloading clears them.</p>
          <p><a href="https://data.cdc.gov/NNDSS/NNDSS-Weekly-Data/x9gk-5huc" target="_blank" rel="noreferrer">CDC NNDSS snapshot</a> · 2025 week 1 to 2026 week 33. Provisional reported counts over the weeks in view. Missing cells are excluded. Counts do not measure individual risk.</p>
          <a href={sdk === 'native'
            ? 'https://github.com/footprintjs/vizfootprint-demos/blob/main/web/site/nndss/framework/native.ts'
            : `https://github.com/footprintjs/vizfootprint-demos/blob/main/frameworks/src/${sdk}.mjs`} target="_blank" rel="noreferrer">View {sdks[sdk]} adapter ↗</a>
        </div>
      </details></div>
    </div>
    <div className="fw-action">
      <span className="fw-kind">Scripted · {sdks[sdk]}
        {reading && <small>Screen {reading.picture.packet.kind}</small>}
        {active && <small>{active.context.delta ? 'Delta' : 'Full view'} · {fmt.format(active.context.selectedRowCount)} cells{active.picture && ' · Screen ' + active.picture.packet.kind}</small>}</span>
      <div role="status" aria-live="polite">
        {busy ? 'Reading the dashboard…' : reading ? reading.text : lead && view
          ? <><b>{lead.tied ? 'Tied maximum' : lead.name} · {fmt.format(lead.count)}</b> reported cases of {view.frame.disease} · {lead.displayed} of {lead.total} regions coloured{active?.selected ? ' · Already selected' : ''}</>
          : !view ? 'Open the map to compare reported counts.' : pending ? 'The map changed. Compare again.'
          : last && view.cursor === last.id ? <>Selected <b>{last.name}</b> on the map. Use Back to replay.</>
          : status || <>Which mapped area reported the most cases of <b>{view.frame.disease}</b>?</>}
      </div>
      {assistant && isArea(companion) && !canChoose &&
        <button type="button" disabled={busy || !view} onClick={() => void perform(undefined, true)}>Most cells</button>}
      {canChoose ? <div className="fw-options">
        <button type="button" disabled={busy} onClick={() => { setPending(undefined); setStatus('Kept your current selection.'); }}>Dismiss</button>
        <button type="button" disabled={busy} className="fw-primary" onClick={() => void perform(active)}>Select {lead?.name}</button>
      </div> : <button type="button" className="fw-primary" disabled={busy || !view} onClick={() => void perform()}>Compare map</button>}
    </div>
  </section>;
}
