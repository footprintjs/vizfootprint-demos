import type { Recipe } from './contract.js';

export interface Entry {
  id: string;
  name: string;
  section: string;
  load: () => Promise<{ default: Recipe }>;
  perspective?: boolean;
}

function group(section: string) {
  return (id: string, name: string, load: Entry['load'], perspective = false): Entry => ({
    id,
    name,
    section,
    load,
    perspective,
  });
}

const compare = group('Compare');
const time = group('Time & progress');
const flow = group('Flows & hierarchy');
const spatial = group('Distributions & space');
const parts = group('Parts of a whole');
const depth = group('Perspective');

// Keep the index light. Visiting a recipe imports its own drawing and shared helpers.
export const catalog = [
  compare('bubble', 'Bubble', () => import('./compare/bubble.js')),
  compare('bullet', 'Bullet', () => import('./compare/bullet.js')),
  compare('pareto', 'Pareto', () => import('./compare/pareto.js')),
  compare('errorbar', 'Error bars', () => import('./compare/errorbar.js')),
  compare('signed', 'Signed stacks', () => import('./compare/signed.js')),
  compare('percent', '100% stacks', () => import('./compare/percent.js')),
  compare('variwide', 'Variable width', () => import('./perspective/variwide.js')),
  time('xrange', 'Time intervals', () => import('./compare/xrange.js')),
  time('timeline', 'Timeline', () => import('./perspective/timeline.js')),
  time('streamgraph', 'Streamgraph', () => import('./compare/streamgraph.js')),
  time('gauge', 'Gauge', () => import('./perspective/gauge.js')),
  time('solidgauge', 'Solid gauge', () => import('./perspective/solidgauge.js')),
  flow('sankey', 'Sankey', () => import('./flows/sankey.js')),
  flow('arcdiagram', 'Arc diagram', () => import('./flows/arcdiagram.js')),
  flow('dependencywheel', 'Dependency wheel', () => import('./flows/dependencywheel.js')),
  flow('organization', 'Organization', () => import('./flows/organization.js')),
  flow('treegraph', 'Tree', () => import('./flows/treegraph.js')),
  flow('sunburst', 'Sunburst', () => import('./flows/sunburst.js')),
  flow('packedbubble', 'Packed bubbles', () => import('./flows/packedbubble.js')),
  spatial('bellcurve', 'Bell curve', () => import('./spatial/bellcurve.js')),
  spatial('contour', 'Contour', () => import('./spatial/contour.js')),
  spatial('tilemap', 'Tile map', () => import('./spatial/tilemap.js')),
  spatial('polygon', 'Polygon', () => import('./spatial/polygon.js')),
  spatial('vector', 'Vector', () => import('./spatial/vector.js')),
  spatial('windbarb', 'Wind barbs', () => import('./spatial/windbarb.js')),
  spatial('wordcloud', 'Word cloud', () => import('./spatial/wordcloud.js')),
  parts('item', 'Item', () => import('./spatial/item.js')),
  parts('pictorial', 'Pictorial', () => import('./spatial/pictorial.js')),
  parts('variablepie', 'Variable pie', () => import('./spatial/variablepie.js')),
  parts('venn', 'Venn', () => import('./flows/venn.js')),
  parts('funnel', 'Funnel', () => import('./flows/funnel.js')),
  parts('pyramid', 'Pyramid', () => import('./flows/pyramid.js')),
  depth('columnpyramid', 'Column pyramids', () => import('./perspective/columnpyramid.js'), true),
  depth('cylinder', 'Cylinders', () => import('./perspective/cylinder.js'), true),
  depth('funnel3d', '3D funnel', () => import('./perspective/funnel3d.js'), true),
  depth('pyramid3d', '3D pyramid', () => import('./perspective/pyramid3d.js'), true),
  depth('scatter3d', '3D scatter', () => import('./perspective/scatter3d.js'), true),
];
export const groups = Array.from(new Set(catalog.map((row) => row.section)));
