import { layerAddress } from 'vizfootprint/def';
import { createDashboardContext } from 'vizfootprint-ui/context';
import { createVizDashboardAssistant } from 'vizfootprint-ui/pointer';
import { applyDashboardUpdate, applyMeasurementUpdate, type DashboardSnapshot, type MeasurementSnapshot } from 'vizfootprint-ui/screen';
import { recipes, titles, type Recipe } from './model.js';

// The local receiver retains both accepted packets for exactly one dataset and chart configuration.
export function connect(recipe: Recipe) {
  const context = createDashboardContext();
  const charts = recipes[recipe].fields.map(field => ({
    viewId: layerAddress('sales', field), title: titles[field], field: 'label', unit: 'USD thousands',
  }));
  const expected = charts.map(chart => chart.viewId);
  let revision = 0;
  const assistant = createVizDashboardAssistant(context, {
    charts, frames: recipe === 'variance' ? [] : ['sales'], pairedPoints: true, showCursor: true,
    glide: true, pointBeforeAnswer: true, scope: () => 'local-sales-' + recipe, revision: () => String(revision),
  });
  let descriptions: DashboardSnapshot | undefined;
  let picture: MeasurementSnapshot | undefined;

  async function receive() {
    const turn = await assistant.prepareWithMeasurements(!!picture);
    if (!turn.current()) return;
    const packet = turn.measurements;
    const next = applyDashboardUpdate(descriptions, turn.packet);
    const read = applyMeasurementUpdate(picture, packet);
    if (!packet.ok || !read || !next) {
      picture = descriptions = undefined;
      return;
    }
    picture = read;
    descriptions = next;
    turn.acknowledge();
    return {
      picture: read, packet, structure: turn.packet,
      async point(label: string) {
        const hits = read.marks.filter(mark => mark.label === label);
        const [subject, peer] = hits;
        if (!subject || hits.length > 2 || !turn.current()) return 0;
        const shown = await turn.showFinding({ snapshot: read.snapshot, subject, peer });
        return turn.current() && shown.ok ? hits.length : 0;
      },
    };
  }
  return {
    context, expected, screen: assistant.marks, receive,
    invalidate() { revision++; },
    close() { assistant.dispose(); },
  };
}

export type Connection = ReturnType<typeof connect>;
export type Read = NonNullable<Awaited<ReturnType<Connection['receive']>>>;
