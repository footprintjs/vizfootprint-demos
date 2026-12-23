/** Where a place stands on the drawing of the country, 975 by 610: the one `us-atlas` made with `geoAlbersUsa`, and two small maps of our own beside it. */
import { geoAlbersUsa, geoMercator } from 'd3-geo';

const country = geoAlbersUsa().scale(1300).translate([487.5, 305]);
const islands = [
  { name: 'Puerto Rico and the Virgin Islands', holds: ([lon]) => lon > -68 && lon < -64, project: geoMercator().center([-66.1, 18.2]).scale(1700).translate([905, 575]) },
  { name: 'Guam and Saipan', holds: ([lon]) => lon > 144 && lon < 147, project: geoMercator().center([145.2, 14.3]).scale(700).translate([625, 580]) },
];
/** The small maps that `us-atlas` does not have, with the shapes to draw on them by their number in its other file. */
export const insets = islands.map(({ name, project }, i) => ({ name, project, shapes: [['72', '78'], ['66', '69']][i] }));

/** The place of a longitude and a latitude, or null when it is on none of the maps. */
export const placeOf = (at) => (islands.find(({ holds }) => holds(at))?.project ?? country)(at);
