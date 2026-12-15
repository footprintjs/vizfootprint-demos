import { layerAddress } from 'vizfootprint/def';
import { recipes, titles, type Recipe } from './model.js';
import { connectScreen } from './useScreen.js';
export type { Connection, Read } from './useScreen.js';

export function connect(recipe: Recipe) {
  const charts = recipes[recipe].fields.map(field => ({
    viewId: layerAddress('sales', field), title: titles[field], field: 'label', unit: 'USD thousands',
  }));
  return connectScreen('local-sales-' + recipe, charts, recipe === 'variance' ? [] : ['sales'], true);
}
