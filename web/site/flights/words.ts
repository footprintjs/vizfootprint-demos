/** What the page says, made from the tables and the record. */
import type { CommitView } from 'vizfootprint/ui';
import { held, type Walk } from '../network-page/steps';
import { added, chainOf, newMinutes, stopAt, wayTo } from './chain';
import { airportOf, flightOf, gaps, nameOf, type Flight, type Reason } from './flights';
import { originOf, type Origin } from './origin';
import { chain, HOURS, MAP, type Asked } from './session';

export const number = (n: number): string => n.toLocaleString('en');
export const count = (n: number, one: string): string => `${number(n)} ${one}${n === 1 ? '' : 's'}`;
export const listed = (names: readonly (string | number)[]): string => names.join(', ').replace(/, ([^,]*)$/, ' and $1');

/** The reasons as the record means them, and as short as they stand in a row. */
export const reasonWords: Readonly<Record<Reason, string>> = { airline: 'the airline', weather: 'extreme weather', system: 'the air traffic system', security: 'security' };
export const shortWords: Readonly<Record<Reason, string>> = { ...reasonWords, airline: 'airline', system: 'air traffic' };

/** A span of time. Above three hours nobody counts in minutes. */
export function span(minutes: number, unit: 'min' | 'minute' = 'min'): string {
  if (minutes < 180) return unit === 'min' ? `${minutes} min` : count(minutes, unit);
  return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
}
export const lateWords = (late: number, unit?: 'min' | 'minute'): string => (late > 0 ? `${span(late, unit)} late` : late < 0 ? `${span(-late, unit)} early` : 'on time');

/** `the 13:30 from San Diego to St. Louis` */
export const titleOf = ({ weekday, planned, from, to }: Flight): string => `the ${weekday && `${weekday} `}${planned} from ${nameOf(from)} to ${nameOf(to)}`;
export const questionWords = (key: string, derivation: string): string => (derivation === 'upstream' ? `Why was ${titleOf(flightOf(key))} late?` : `What came after ${titleOf(flightOf(key))}?`);

const causes = (one: Flight): string => listed(newMinutes(one).map(({ reason, minutes }) => `${reasonWords[reason]} (${span(minutes)})`));
const earlier = (back: number): string => (back === 1 ? 'one flight earlier' : `${back} flights earlier`);

/** Why a walk back goes no further than this flight, though some of its minutes may have begun before it. Empty when none of them did. */
export function stopWords(first: Flight): string {
  const stop = stopAt(first), { late, stood, date } = gaps.get(first.flight) ?? {};
  return stop === undefined ? '' : {
    little: 'no reason is kept under 15 minutes',
    'turned away': 'no reason is kept for a flight that had to land somewhere else first',
    none: 'the record of this month shows no earlier flight by this plane',
    part: `the flight before${date ? `, planned for ${date},` : ''} had to land somewhere else, and this plane flew only a part of it`,
    elsewhere: 'the flight before ended at another airport',
    'long before': `the record shows no flight by this plane in the ${span(stood ?? 0)} before`,
    'on time': `the flight before came in ${lateWords(late ?? 0, 'minute')}`,
    'too little': `the flight before was only ${lateWords(late ?? 0, 'minute')}`,
  }[stop];
}

/** What the row of a flight says when most of the delay in question began there. */
export const beginWords = (origin: Origin | undefined, one: Flight): string => (origin?.says === 'one' && origin.at === one ? `${origin.all ? 'it' : 'most of it'} began here` : '');

/** The answer to "why was it late?": how much came with the plane, and where most of the delay began. */
export function whyWords(one: Flight): string {
  if (one.turnedAway) return `It had to land somewhere else first, and came in ${lateWords(one.late, 'minute')}. No reason is kept for such a flight.`;
  if (one.handed === null) return `It was only ${lateWords(one.late, 'minute')}, and under 15 minutes no reason is kept.`;
  const way = wayTo(one), origin = originOf(one), backTo = (at: Flight) => way.length - 1 - way.indexOf(at);
  if (origin.says === 'one' && origin.at === one) return `${origin.all ? 'This' : 'Most of this'} delay began here. The record names ${causes(one)}.${one.handed ? ` ${span(one.handed, 'minute')} more came with the plane.` : ''}`;

  const came = `${one.handed === one.late ? 'All' : `${one.late < 180 ? one.handed : span(one.handed)} of`} ${span(one.late, 'minute')} came with the plane.`;
  if (origin.says === 'one') return `${came} ${origin.all ? 'It' : 'Most of it'} began ${earlier(backTo(origin.at))}: ${titleOf(origin.at)} was ${lateWords(origin.at.late, 'minute')}. The record names ${causes(origin.at)}.`;
  if (origin.says === 'several') {
    const fresh = way.filter(added), most = fresh.reduce((a, b) => (added(b) > added(a) ? b : a));
    return `${came} No single flight brought most of it. New minutes came up on ${count(fresh.length, 'flight')}, the most at ${titleOf(most)}: ${causes(most)}.`;
  }
  const no = 'does not say where most of this delay began.';
  if (origin.because === 'made up') return `${came} The plane made up time on the way, and the record does not say which minutes those were. So it ${no}`;
  if (origin.because === 'rest') return `${came} For up to ${origin.rest} of them the record does not say where they are from, and they could make the difference. So it ${no}`;
  const first = way[0]!, stop = stopAt(first), back = way.length - 1, where = back ? `The walk back ends ${earlier(back)}, at ${titleOf(first)}. ` : '';
  const why = stop === 'little' ? `It was only ${lateWords(first.late, 'minute')}, and under 15 minutes no reason is kept.`
    : stop === 'turned away' ? `It had to land somewhere else first, and came in ${lateWords(first.late, 'minute')}. No reason is kept for such a flight.`
    : `${back ? 'There' : 'But'} ${stopWords(first)}${stop === 'too little' ? `, too little for ${span(first.handed!, 'minute')}` : ''}.`;
  return `${came} ${where}${why} So the record ${no}`;
}
/** The answer to "what came after it?". The plane may have gone on late the day after, and the page does not look there. */
export function afterWords(one: Flight): string {
  const all = chainOf(one.flight), rest = all.slice(all.indexOf(one) + 1), last = rest.at(-1);
  if (!last) return 'The page finds no later flight on this day that lost time because of this one.';
  const late = lateWords(last.late, 'minute');
  return rest.length === 1 ? `The page finds one more flight that lost time because the plane came in late: ${titleOf(last)}. It was ${late}.`
    : `The page finds ${rest.length} more flights that lost time because the plane came in late. The last of them, ${titleOf(last)}, was ${late}.`;
}
export const answerWords = ({ seed, derivation }: Walk): string => (derivation === 'upstream' ? whyWords : afterWords)(flightOf(seed));

/** `between 16:00 and 24:00`. Parts of the day that do not follow each other are counted. */
export function hourWords(parts: readonly string[]): string {
  const all = [...parts].sort(), [from, to] = [all[0]!.slice(0, 2), all.at(-1)!.slice(3)], each = Number(all[0]!.slice(3)) - Number(from);
  return Number(to) - Number(from) === each * all.length ? `between ${from}:00 and ${to}:00` : `in ${all.length} parts of the day`;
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
    const all = chainOf(walk.seed).map(({ flight }, i) => ({ flight, nth: i + 1 }));
    if (all.length === 1) return 'This is the way it flew. The page finds no other late flight on this day that is connected to it.';
    const others = all.filter(({ flight }) => flight !== walk.seed && !walk.ids.includes(flight)).map(({ nth }) => nth);
    return `The numbers follow the plane from flight to flight.${others.length ? ` ${listed(others)} ${others.length === 1 ? 'is' : 'are'} not part of the answer.` : ''}`;
  }
  if (airport === undefined) return `Each dot is an airport. The larger it is, the more flights left there${hours.length ? ` ${hourWords(hours)}` : ''} and came in late. Press one.`;
  const { name, flew, late } = airportOf(airport);
  return `${number(late)} of ${count(flew, 'flight')} from ${name} came in 15 minutes late or more. The lines go to where they flew. Now choose a flight.`;
}
