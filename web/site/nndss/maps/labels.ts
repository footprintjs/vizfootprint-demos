import type { GeoGeometry, GeoRing } from 'vizfootprint-ui';
import type { SpatialPoint } from 'vizfootprint-ui/geo';

function area(ring: GeoRing): number {
  let twice = 0;
  for (let i = 1; i < ring.length; i++) {
    const [x, y] = ring[i]!;
    const [a, b] = ring[i - 1]!;
    twice += x * b - y * a;
  }
  return Math.abs(twice);
}

/** Interior spans on a horizontal scan line. Pair crossings from all rings to skip holes. */
function intersections(polygon: readonly GeoRing[], y: number): number[] {
  const hits: number[] = [];
  for (const ring of polygon) {
    for (let i = 1; i < ring.length; i++) {
      const [x0, y0] = ring[i - 1]!;
      const [x1, y1] = ring[i]!;
      if ((y0 > y) !== (y1 > y)) hits.push(x0 + (x1 - x0) * (y - y0) / (y1 - y0));
    }
  }
  return hits.sort((a, b) => a - b);
}

/** A reference dot inside the largest Albers outline. It does not locate any case. */
export function labelPoint(geometry: GeoGeometry): SpatialPoint {
  const parts = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const polygon = parts.reduce<readonly GeoRing[]>((largest, part) =>
    area(part[0] ?? []) > area(largest[0] ?? []) ? part : largest, []);
  const outer = polygon[0] ?? [];
  const xs = outer.map(p => p[0]), ys = outer.map(p => p[1]);
  const width = Math.max(...xs) - Math.min(...xs);
  const top = Math.min(...ys), height = Math.max(...ys) - top;
  let label: SpatialPoint | undefined;
  let best = -Infinity;
  // Prefer a wide span near mid-height. A plain bounding-box centre can land in water.
  for (let j = 0; j < 39; j++) {
    const y = top + height * (j + 0.5) / 39;
    const hits = intersections(polygon, y);
    for (let i = 1; i < hits.length; i += 2) {
      const left = hits[i - 1]!, right = hits[i]!;
      const score = (right - left) / width - 1.95 * Math.abs((y - top) / height - 0.5);
      if (right > left && score > best) {
        label = [(left + right) / 2, y];
        best = score;
      }
    }
  }
  if (!label) throw new Error('Could not place a reference dot inside the reporting area.');
  return label;
}
