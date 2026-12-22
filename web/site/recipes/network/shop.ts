/** An invented café: its things, the lines that say what supplies what, its departments, and what is broken. */
export type Thing = {
  /** The name is the key. Every line names its two ends by it. */
  readonly thing: string;
  readonly department: string;
  /** The hour of the morning it has to be ready. */
  readonly ready: number;
};
export type Line = {
  readonly line: number;
  readonly from: string;
  readonly to: string;
  /** Water runs through a pipe. A person carries everything else. */
  readonly how: 'pipe' | 'hand';
};
/** A row of the map to go inside: a department, or a thing in it. A department names itself in both columns. */
export type Place = {
  readonly place: string;
  readonly department: string;
  /** How it is doing, in words. */
  readonly state: string;
  readonly health: 'good' | 'warning' | 'bad';
};
export type Fault = {
  readonly fault: string;
  readonly place: string;
  readonly state: 'open' | 'mended';
};

const departments: Readonly<Record<string, readonly (readonly [thing: string, ready: number])[]>> = {
  Deliveries: [['Flour', 4], ['Coffee beans', 4], ['Veg box', 5], ['Milk', 5]],
  Stores: [['Cold room', 6], ['Dry store', 5], ['Water filter', 4]],
  Bakery: [['Oven', 8], ['Cake bench', 7], ['Dough mixer', 6]],
  Kitchen: [['Egg pan', 8], ['Soup pot', 11], ['Sandwich bench', 10], ['Prep bench', 7]],
  'Coffee bar': [['Bean grinder', 6], ['Milk jugs', 7], ['Tea urn', 6], ['Coffee machine', 8]],
  Counter: [['Bread shelf', 9], ['Cake stand', 9], ['Drinks bar', 9], ['Sandwich fridge', 11], ['Lunch tray', 13]],
};
const supplies: Readonly<Record<string, readonly string[]>> = {
  Flour: ['Dry store'],
  'Coffee beans': ['Dry store'],
  Milk: ['Cold room'],
  'Veg box': ['Cold room'],
  'Dry store': ['Dough mixer', 'Bean grinder'],
  'Cold room': ['Milk jugs', 'Prep bench', 'Cake bench'],
  'Water filter': ['Dough mixer', 'Coffee machine', 'Tea urn'],
  'Dough mixer': ['Cake bench', 'Oven'],
  'Cake bench': ['Oven'],
  Oven: ['Bread shelf', 'Cake stand'],
  'Prep bench': ['Soup pot', 'Egg pan'],
  'Egg pan': ['Sandwich bench'],
  'Bread shelf': ['Sandwich bench'],
  'Sandwich bench': ['Sandwich fridge'],
  'Bean grinder': ['Coffee machine'],
  'Milk jugs': ['Coffee machine'],
  'Coffee machine': ['Drinks bar'],
  'Tea urn': ['Drinks bar'],
  'Soup pot': ['Lunch tray'],
  'Cake stand': ['Lunch tray'],
  'Sandwich fridge': ['Lunch tray'],
  'Drinks bar': ['Lunch tray'],
};

export const things: readonly Thing[] = Object.entries(departments).flatMap(([department, held]) =>
  held.map(([thing, ready]) => ({ thing, department, ready })));
export const lines: readonly Line[] = Object.entries(supplies).flatMap(([from, supplied]) => supplied.map((to) => ({ from, to })))
  .map((ends, i) => ({ line: i + 1, ...ends, how: ends.from === 'Water filter' ? 'pipe' : 'hand' }));

/** The columns that make the two tables a network. */
export const columns = { key: 'thing', source: 'from', target: 'to', edgeKey: 'line' } as const;
/** What a person calls the two ends of a line. */
export const ends = { source: 'supplier', target: 'receiver' } as const;

export const faults: readonly Fault[] = [
  { fault: 'No steam', place: 'Coffee machine', state: 'open' },
  { fault: 'The handle is loose', place: 'Coffee machine', state: 'open' },
  { fault: 'The water runs slowly', place: 'Water filter', state: 'open' },
  { fault: 'The door does not close', place: 'Cold room', state: 'open' },
  { fault: 'Too hot at the back', place: 'Oven', state: 'open' },
  { fault: 'One bulb is out', place: 'Cake stand', state: 'open' },
  { fault: 'The blade was blunt', place: 'Bean grinder', state: 'mended' },
  { fault: 'One ring stayed cold', place: 'Soup pot', state: 'mended' },
];
/** What does not simply work. A department is as well as the worst thing in it. */
const ailing: Readonly<Record<string, readonly [state: string, health: Place['health']]>> = {
  'Coffee machine': ['stopped', 'bad'], 'Water filter': ['slow', 'warning'], 'Cold room': ['needs care', 'warning'], Oven: ['needs care', 'warning'], 'Cake stand': ['needs care', 'warning'],
  'Coffee bar': ['one stopped', 'bad'], Stores: ['needs care', 'warning'], Bakery: ['needs care', 'warning'], Counter: ['needs care', 'warning'],
};
const placed = (place: string, department: string): Place => {
  const [state, health] = ailing[place] ?? ['works', 'good'];
  return { place, department, state, health };
};
export const places: readonly Place[] = [
  ...Object.keys(departments).map((department) => placed(department, department)),
  ...things.map(({ thing, department }) => placed(thing, department)),
];
