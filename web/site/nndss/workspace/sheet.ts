import { createSessionView, sessionSource } from 'vizfootprint-ui';
import { createDashboardContext } from 'vizfootprint-ui/context';
import type { OpenSheet, WorkspaceAssistant } from 'vizfootprint-studio/workspace';
import { areaAddress, companions } from '../framework/compare.js';
import { mapStore } from '../framework/map.js';
import { boot } from '../bootDashboard.js';

export const sheets = [
  { id: 'cases', label: 'Cases', chart: 'diseases' },
  { id: 'weekly', label: 'Weekly', chart: 'weeks' },
  { id: 'reporting', label: 'Reporting', chart: 'coverage' },
] as const;
export const sourceVersion = 'cdc-nndss-2026-w33';

export async function openDashboard({ id, signal, namespace }: OpenSheet, owner: WorkspaceAssistant) {
  const booted = await boot();
  const { surface } = booted;
  if (signal.aborted) {
    await surface.dashboard.close();
    throw Error('Closed');
  }
  const sheet = sheets.find(s => s.id === id)!;
  const store = mapStore(() => surface.session.cursor());
  const context = createDashboardContext({ includeHover: false });
  const view = createSessionView(sessionSource(surface.session), { as: 'user', defaultLayout: 'grid' });
  const assistant = owner.bind(id, context, {
    charts: [
      { viewId: 'map', title: 'CDC reported state counts', field: 'jurisdiction', unit: 'cases' },
      { viewId: areaAddress, title: 'CDC cells by area type', field: 'kind', unit: 'cells' },
    ],
    describeOnly: companions.map(([id]) => id),
    scope: () => signal.aborted ? null : namespace,
    revision: () => surface.session.cursor() ?? 'start',
    pages: true, showCursor: true,
  });
  assistant.suspend(areaAddress);
  return {
    value: { sheet, booted, view, store, context, assistant, signal, marks: assistant.marks('map') },
    dispose() {
      assistant.dispose();
      view.dispose();
      void surface.dashboard.close();
    },
  };
}

export type CdcSheet = Awaited<ReturnType<typeof openDashboard>>['value'];
