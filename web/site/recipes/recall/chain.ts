/** An invented salad maker: which field feeds which kitchen, which truck drives for it, and which shops sell the salad. */
export type Kind = 'field' | 'kitchen' | 'truck' | 'shop';
export type Place = {
  /** The name is the key. Every trip names its two ends by it. */
  readonly place: string;
  readonly kind: Kind;
  /** What a field grows. */
  readonly grows: 'tomatoes' | 'lettuce' | 'cucumbers' | 'basil' | null;
  /** The guests of a shop who fell sick. */
  readonly sick: number | null;
  /** The boxes of salad that are still on the shelf of a shop. */
  readonly boxes: number | null;
};
export type Trip = { readonly trip: number; readonly from: string; readonly to: string };

/** The columns of the map, from left to right. */
export const kinds: readonly { readonly kind: Kind; readonly title: string }[] = [
  { kind: 'field', title: 'Fields' }, { kind: 'kitchen', title: 'Kitchens' }, { kind: 'truck', title: 'Trucks' }, { kind: 'shop', title: 'Shops' },
];

const nothing = { grows: null, sick: null, boxes: null } as const;
const field = (place: string, grows: NonNullable<Place['grows']>): Place => ({ ...nothing, place, kind: 'field', grows });
const shop = (place: string, boxes: number, sick: number | null = null): Place => ({ ...nothing, place, kind: 'shop', boxes, sick });
export const places: readonly Place[] = [
  field('Hill field', 'tomatoes'), field('River field', 'lettuce'), field('Lake field', 'cucumbers'), field('Mill field', 'basil'),
  ...['Kitchen 1', 'Kitchen 2', 'Kitchen 3'].map((place): Place => ({ ...nothing, place, kind: 'kitchen' })),
  ...['Truck 1', 'Truck 2', 'Truck 3'].map((place): Place => ({ ...nothing, place, kind: 'truck' })),
  shop('Airport', 12), shop('Beach', 7), shop('Station', 4, 3), shop('School', 5, 2), shop('Hospital', 9), shop('Market', 14), shop('Park', 11), shop('Harbour', 8),
];
const onward: Readonly<Record<string, readonly string[]>> = {
  'Hill field': ['Kitchen 1'],
  'River field': ['Kitchen 1', 'Kitchen 2'],
  'Lake field': ['Kitchen 2', 'Kitchen 3'],
  'Mill field': ['Kitchen 3'],
  'Kitchen 1': ['Truck 1'],
  'Kitchen 2': ['Truck 2'],
  'Kitchen 3': ['Truck 3'],
  'Truck 1': ['Airport', 'Beach', 'Station'],
  'Truck 2': ['School', 'Hospital', 'Market'],
  'Truck 3': ['Market', 'Park', 'Harbour'],
};
export const trips: readonly Trip[] = Object.entries(onward).flatMap(([from, all]) => all.map((to) => ({ from, to }))).map((ends, i) => ({ trip: i + 1, ...ends }));

/** The columns that make the two tables a network. */
export const columns = { key: 'place', source: 'from', target: 'to', edgeKey: 'trip' } as const;
/** The map is one view with two layers, one for each table. */
export const map = { nodes: 'map~places', edges: 'map~trips' } as const;
/** What a person calls the two ends of a line. */
export const ends = { source: 'who sends it', target: 'who gets it' } as const;

export const placeOf = (name: string): Place => places.find(({ place }) => place === name)!;
/** The shops with sick guests. The story begins there. */
export const reports: readonly string[] = places.filter(({ sick }) => sick !== null).map(({ place }) => place);
