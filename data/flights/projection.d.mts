import type { GeoProjection } from 'd3-geo';

export const insets: readonly { readonly name: string; readonly project: GeoProjection; readonly shapes: readonly string[] }[];
export function placeOf(airport: string, at: readonly [lon: number, lat: number] | undefined): [x: number, y: number];
