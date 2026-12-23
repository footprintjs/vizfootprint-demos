#!/usr/bin/env node
/**
 * The outline of the country under the airports, small enough to come with a page: `node data/flights/land.mjs`
 *
 * It is the drawing of `us-atlas` (see ../geo/LICENSE-us-atlas) with fewer points: whole numbers, and none that is
 * nearer than two pixels to the one before it. Puerto Rico, the Virgin Islands, Guam and Saipan stand on small maps.
 */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { feature, merge, mesh } from 'topojson-client';
import { insets } from './projection.mjs';

const require = createRequire(import.meta.url);
const drawn = require('us-atlas/states-albers-10m.json'), round = require('us-atlas/states-10m.json');

/** A line as path data. A ring that is too small to see is left out. */
function line(points, closed) {
  const kept = [];
  for (const [x, y] of points) {
    const last = kept.at(-1), next = [Math.round(x), Math.round(y)];
    if (!last || Math.hypot(next[0] - last[0], next[1] - last[1]) >= 2) kept.push(next);
  }
  return kept.length < (closed ? 3 : 2) ? '' : `M${kept.map((at) => at.join(' ')).join('L')}${closed ? 'Z' : ''}`;
}
const rings = ({ coordinates }) => coordinates.flat();
const own = insets.flatMap(({ project, shapes }) => round.objects.states.geometries.filter(({ id }) => shapes.includes(id))
  .flatMap((shape) => { const { geometry } = feature(round, shape); return geometry.type === 'Polygon' ? geometry.coordinates : rings(geometry); })
  .map((ring) => ring.map((at) => project(at))));

const out = {
  frame: [975, 610],
  land: [...rings(merge(drawn, drawn.objects.states.geometries)), ...own].map((ring) => line(ring, true)).join(''),
  borders: mesh(drawn, drawn.objects.states, (a, b) => a !== b).coordinates.map((one) => line(one, false)).join(''),
};
writeFileSync(new URL('land.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(`land ${out.land.length} characters, borders ${out.borders.length}`);
