/** What the page says, made from the tables and the record. */
import type { CommitView } from 'vizfootprint/ui';
import { held, type Walk } from '../network-page/steps';
import { added, chainOf, endOf, newMinutes, wayTo } from './chain';
import { airportOf, flightOf, gaps, nameOf, type Flight, type Reason } from './flights';
import { chain, HOURS, MAP, type Asked } from './session';

export const number = (n: number): string => n.toLocaleString('en');
export const count = (n: number, one: string): string => `${number(n)} ${one}${n === 1 ? '' : 's'}`;
export const listed = (names: readonly string[]): string => names.join(', ').replace(/, ([^,]*)$/, ' and $1');

/** The reasons as the record means them, and as short as they stand in a row. */
export const reasonWords: Readonly<Record<Reason, string>> = { airline: 'the airline', weather: 'extreme weather', system: 'the air traffic system', security: 'security' };
export const shortWords: Readonly<Record<Reason, string>> = { ...reasonWords, airline: 'airline', system: 'air traffic' };

/** A span of time. Above three hours nobody counts in minutes. */
export function span(minutes: number, unit: 'min' | 'minute' = 'min'): string {
  if (minutes < 180) return unit === 'min' ? `${minutes} min` : count(minutes, unit);
  return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
}
export const lateWords = (late: number, unit?: 'min' | 'minute'): string => (late > 0 ? `${span(late, unit)} late` : late < 0 ? `${span(-late, unit)} early` : 'on time');

/** `the 19:27 from Los Angeles to Seattle` */
export const titleOf = ({ today, planned, from, to }: Flight): string => `the ${today ? '' : 'Sunday '}${planned} from ${nameOf(from)} to ${nameOf(to)}`;
export const questionWords = (key: string, derivation: string): string => (derivation === 'upstream' ? `Why was ${titleOf(flightOf(key))} late?` : `What came after ${titleOf(flightOf(key))}?`);

const causes = (one: Flight): string => listed(newMinutes(one).map(({ reason, minutes }) => `${reasonWords[reason]} (${span(minutes)})`));
const earlier = (back: number): string => (back === 1 ? 'one flight earlier' : `${back} flights earlier`);

/** Why a walk back stops at this flight, though its plane came in late. Empty when the record says where the delay began. */
export function stopWords(first: Flight): string {
  const end = endOf(first), late = gaps.get(first.flight)?.before?.late ?? 0;
  return {
    cause: '',
    little: 'no reason is kept under 15 minutes',
    none: 'the record holds no earlier flight of this plane',
    elsewhere: 'the flight before ended in another city',
    'turned away': 'the flight before was sent to another airport',
    'on time': `the flight before came in ${lateWords(late, 'minute')}`,
    'too little': `the flight before was only ${lateWords(late, 'minute')}`,
  }[end];
}

/** The answer to "why was it late?": how much came with the plane, where the walk back ends, and what came up on the way. */
export function whyWords(one: Flight): string {
  if (one.handed === null) return `It was only ${lateWords(one.late, 'minute')}, and under 15 minutes no reason is kept.`;
  const way = wayTo(one), first = way[0]!, end = endOf(first), back = way.length - 1;
  // the first flight may have some minutes from its plane too, and then not all of the delay began there
  const small = first.handed ? ` ${span(first.handed, 'minute')} more came with the plane.` : '';
  if (!back && end === 'cause') return `${small ? 'Most of this' : 'This'} delay began here. The record names ${causes(one)}.${small}`;
  const came = `${one.handed === one.late ? 'All' : `${one.late < 180 ? one.handed : span(one.handed)} of`} ${span(one.late, 'minute')} came with the plane.`;
  const where = back ? `The walk back ends ${earlier(back)}, at ${titleOf(first)}. ` : '';
  const ends = end === 'cause' ? `${small ? 'Most of it' : 'It'} began ${earlier(back)}: ${titleOf(first)} was ${lateWords(first.late, 'minute')}. The record names ${causes(first)}.${small}`
    : end === 'little' ? `${where}It was only ${lateWords(first.late, 'minute')}, and under 15 minutes no reason is kept.`
    : `${where}${back ? 'There' : 'But'} ${stopWords(first)}${end === 'too little' ? `, too little for ${span(first.handed!, 'minute')}` : ''}. So the record does not say where this delay began.`;
  // what came up on the way may be more than what it began with, and then a person wants to know where
  const late = way.slice(1), more = added(late), most = late.reduce((a, b) => (added([b]) > added([a]) ? b : a), first);
  return `${came} ${ends}${more ? ` ${span(more, 'minute')} more came up on the way${most === first ? '' : `, the most at ${titleOf(most)}: ${causes(most)}`}.` : ''}`;
}
/** The answer to "what came after it?". */
export function afterWords(one: Flight): string {
  const all = chainOf(one.flight), rest = all.slice(all.indexOf(one) + 1), last = rest.at(-1);
  if (!last) return 'The record names no later flight that was late because of this one.';
  return `${rest.length === 1 ? 'One more flight was' : `${rest.length} more flights were`} late because the plane was. The last one, ${titleOf(last)}, was ${lateWords(last.late, 'minute')}.`;
}
export const answerWords = ({ seed, derivation }: Walk): string => (derivation === 'upstream' ? whyWords : afterWords)(flightOf(seed));

/** `between 18:00 and 24:00`. Parts of the day that do not follow each other are counted. */
export function hourWords(parts: readonly string[]): string {
  const all = [...parts].sort(), [from, to] = [all[0]!.slice(0, 2), all.at(-1)!.slice(3)];
  return Number(to) - Number(from) === 3 * all.length ? `between ${from}:00 and ${to}:00` : `in ${all.length} parts of the day`;
}
/** Which flights the list shows. */
export const shownWords = ({ airport, hours }: Pick<Asked, 'airport' | 'hours'>): string =>
  `${airport === undefined ? '' : ` from ${nameOf(airport)}`}${hours.length ? ` ${hourWords(hours)}` : ''}`;

/** One step of the history. */
export function stepWords(step: Pick<CommitView, 'viewId' | 'kind' | 'field' | 'value'>): string {
  const { picked, walk } = held([step], step.viewId!);
  if (step.viewId === chain.edges) return walk ? questionWords(walk.seed, walk.derivation) : 'Back to the list';
  if (step.viewId === MAP) return picked.length ? `Flights from ${nameOf(String(picked[0]))}` : 'Let go of the airport';
  return step.viewId === HOURS && picked.length ? `Flights ${hourWords(picked.map(String))}` : 'Let go of the hours';
}

/** The line under the map: what is on it, and what to press next. */
export function nowWords({ walk, airport, hours }: Asked): string {
  if (walk) {
    const others = chainOf(walk.seed).filter(({ flight }) => flight !== walk.seed);
    if (!others.length) return 'This is the way it flew. No other late flight hangs together with it.';
    return `The numbers follow the plane from flight to flight.${others.some(({ flight }) => !walk.ids.includes(flight)) ? ' What is grey is not part of the answer.' : ''}`;
  }
  if (airport === undefined) return `Each dot is an airport. The larger it is, the more flights left there${hours.length ? ` ${hourWords(hours)}` : ''} and came in late. Press one.`;
  const { name, flew, late } = airportOf(airport);
  return `${number(late)} of ${count(flew, 'flight')} from ${name} came in 15 minutes late or more. The lines go to where they flew. Now choose a flight.`;
}
