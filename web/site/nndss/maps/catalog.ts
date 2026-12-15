// These stable keys are also the demo links in the package README.
export const examples = [
  { id: 'counts', task: 'F30', name: 'Region counts',
    hint: 'Compare case totals with the number of weeks reported. Switch to Giardiasis to see gaps in coverage.' },
  { id: 'picks', task: 'F31', name: 'Multi-select',
    hint: 'Pick a state, then Shift-click another or press Shift+Enter. The list marks both states and keeps every row.' },
  { id: 'layers', task: 'F32', name: 'Layers',
    hint: 'Zoom in and drag the map. Each dot follows its state outline. Switch off the dots to see the base layer.' },
  { id: 'zoom', task: 'F33', name: 'Zoom & replay',
    hint: 'Pick Ohio and zoom to the selection. Use Back and Forward below the map. Watch the count stay the same.' },
  { id: 'filter', task: 'F34', name: 'Area filters',
    hint: 'Draw a box, lasso or radius around the dots, then apply the filter. Filter to view uses the current map bounds.' },
  { id: 'engine', task: 'F35', name: 'Data size',
    hint: 'Change the estimated size or available engines. This plan leaves the current chart and its history intact.' },
  { id: 'replay', task: 'F27', name: 'Saved finding',
    hint: 'Pick one region, save its count, then change the reporting period. Reopen the finding to revisit the cited map.' },
  { id: 'period', task: 'F28', name: 'Reporting period',
    hint: 'Preview a year with the arrow keys. Press Enter to update the map and comparison together. The year totals keep both years.' },
  { id: 'groups', task: 'F29', name: 'Group preview',
    hint: 'Hover or focus the rightmost bin to outline its areas. Press Enter to filter the comparison. Step back to restore it.' },
] as const;

export type Example = typeof examples[number];
export function exampleFor(id: string | null): Example {
  return examples.find(item => item.id === id) ?? examples[0];
}
