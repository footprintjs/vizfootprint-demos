/** Three questions a scripted agent answers on the charts, with the presses a person would make. */
import type { Script } from '../network-page/agent';
import type { Question } from '../network-page/useAsked';
import { added, endOf, ends, handedOn, wayTo, type End } from './chain';
import { lateOnes, nameOf, type Flight } from './flights';
import { askedNow, chain, HOURS, MAP, type Flights } from './session';
import { count, span } from './words';

/** The flight with the longest walk back that ends this way. Of several, the one that was the latest where the walk ends. */
function furthest(end: End): Flight {
  const all = lateOnes.map((one) => ({ one, way: wayTo(one) })).filter(({ way }) => endOf(way[0]!) === end);
  return all.sort((a, b) => b.way.length - a.way.length || b.way[0]!.late - a.way[0]!.late)[0]!.one;
}
export const example = lateOnes.find(({ from, to, planned }) => from === 'LAX' && to === 'SEA' && planned === '19:27')!;
export const small = furthest('little'), unknown = furthest('too little');

export function questionsOn({ view }: Flights): readonly Question[] {
  /** To the airport, to the time of day, and then to the flight. What is there already is not pressed again. */
  const goTo = (one: Flight): Script => async (press) => {
    const now = () => askedNow(view.getState()), { walk } = now();
    if (walk?.seed === one.flight && walk.derivation === 'upstream') return;
    if (now().airport !== one.from) await press({ viewId: MAP, field: 'airport', value: one.from, intent: `it left from ${nameOf(one.from)}` });
    else if (walk) await press({ viewId: chain.edges, field: 'before', seed: null, walk: { derivation: 'upstream' }, intent: 'back to the list' });
    const { hours } = now();
    if (hours.length !== 1 || hours[0] !== one.part) await press({ viewId: HOURS, field: 'part', value: one.part, intent: `it was planned for ${one.planned}` });
    await press({ viewId: chain.edges, field: 'before', seed: one.flight, walk: { derivation: 'upstream' }, intent: 'this is the one' });
  };
  const [began] = wayTo(example), [first, ...rest] = wayTo(small), fresh = rest.filter((one) => added([one])).length;
  return [
    { ask: `Why was the ${example.planned} from ${nameOf(example.from)} to ${nameOf(example.to)} late?`, script: goTo(example),
      answer: () => `It began with the ${began!.planned} to ${nameOf(began!.to)}, ${count(wayTo(example).length - 1, 'flight')} earlier. The numbers follow the plane.` },
    { ask: 'Is there always one cause?', script: goTo(small),
      answer: () => `No. This plane was ${span(first!.late, 'minute')} late with the ${first!.planned}, and ${span(small.late, 'minute')} late with the ${small.planned}. New minutes came up on ${fresh === rest.length ? 'all' : `${fresh} of the`} ${rest.length} flights after the first.` },
    { ask: 'Does the record always know?', script: goTo(unknown),
      answer: () => `No. Here it does not say where the delay began. That is so for ${Math.round(100 * (1 - ends.cause / handedOn.length))} of 100 late flights whose plane came in late.` },
  ];
}
