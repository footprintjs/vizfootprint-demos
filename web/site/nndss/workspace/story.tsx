import { useLayoutEffect, useRef, useState } from 'react';
import { chipWords, VizMap } from 'vizfootprint-ui';
import { pinCitation, WorkspaceStory, type WorkspaceFigure, type WorkspaceSlide } from 'vizfootprint-studio/workspace';
import { mapLeader } from '../framework/map.js';
import { sourceVersion, type CdcSheet } from './sheet.js';

/** Capture one exact committed picture. Never seek the live desk to read a slide. */
export function capture({ sheet, booted, store, signal, view }: CdcSheet): WorkspaceFigure | undefined {
  const current = store.current();
  const state = view.getState();
  if (!current || !current.cursor || current.frame.readOnly || signal.aborted ||
      !store.matches(current) || state.cursor !== current.cursor) return;
  const { frame } = current;
  const leader = mapLeader(frame);
  if (!leader || leader.tied) return;
  const citation = pinCitation({
    sheetId: sheet.id, revision: 'nndss-1', sourceVersion, commitId: current.cursor, chartId: 'map',
  });
  const scope = frame.window;
  if (!scope?.period) return;
  const filters = state.selections.filter(s => scope.filters.includes(s.viewId)).map(chipWords).join(' · ') || 'No linked filters';
  const data = frame.rows.map(({ region, value }) => ({ region, value }));
  const geo = booted.geo;
  return {
    citation, label: sheet.label, signal, value: leader.count, filters,
    period: scope.period,
    phrase: leader.name + ' led with ' + leader.count.toLocaleString('en-US') + ' cases',
    measure: frame.disease + ' · largest mapped total', unit: 'cases',
    render: lit => <div ref={node => { if (node) node.inert = true; }} aria-hidden="true"><VizMap viewId={sheet.id + '-saved'}
      geo={geo} coordinates="planar" data={data} regionField="jurisdiction"
      valueLabel="cases" selected={lit ? leader.name : null} width={440} height={284} /></div>,
  };
}

export function Story({ figures, close }: { figures: readonly WorkspaceFigure[]; close(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  const slides: WorkspaceSlide[] = figures.map((figure, i) => ({
    id: String(i), citations: [figure.citation], text: 'Highest reported total among coloured regions at this saved step.',
  }));
  if (figures.length > 1) slides.unshift({
    id: 'compare', citations: figures.map(f => f.citation),
    text: 'How do the leading regions compare across the saved views?',
  });
  return <dialog className="cdc-slides vzf" ref={dialog} aria-label="Saved map findings"
    onCancel={e => { e.preventDefault(); close(); }}>
    <header><strong>CDC · Saved findings</strong><button type="button" onClick={close}>Return to sheets</button></header>
    <WorkspaceStory slides={slides} index={index} onIndexChange={setIndex}
      resolve={pin => figures.find(f => f.citation.sheetId === pin.sheetId && !f.signal?.aborted)} />
    <small>Each map has its own colour scale. Compare the labelled counts. Provisional reports. Blank areas can include missing reports. Counts do not measure individual risk.</small>
  </dialog>;
}
