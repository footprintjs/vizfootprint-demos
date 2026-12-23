/** Three questions a scripted agent answers on the charts, with the presses a person would make. */
import type { Script } from '../network-page/agent';
import type { Question } from '../network-page/useAsked';
import { added, wayTo } from './chain';
import { lateOnes, nameOf, type Flight } from './flights';
import { answers, originOf } from './origin';
import { askedNow, chain, HOURS, MAP, type Flights } from './session';
import { count, number, span, titleOf } from './words';

const find = (from: string, planned: string, to: string): Flight => lateOnes.find((one) => one.from === from && one.planned === planned && one.to === to)!;
/** One flight for each answer the record can give: most of the delay began on one flight, it came bit by bit, and the record does not say it. */
export const example = find('SAN', '13:30', 'STL'), several = find('LAS', '20:45', 'STL'), unknown = find('CLT', '20:30', 'ATL');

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
  const origin = originOf(example), began = origin.says === 'one' ? origin.at : example, way = wayTo(example), [first, ...rest] = wayTo(several), fresh = rest.filter(added).length;
  return [
    { ask: `Why was ${titleOf(example)} late?`, script: goTo(example),
      answer: () => `Most of it began with the ${began.planned} to ${nameOf(began.to)}, ${count(way.length - 1 - way.indexOf(began), 'flight')} earlier. The numbers follow the plane.` },
    { ask: 'Is there always one cause?', script: goTo(several),
      answer: () => `No. This plane was ${span(first!.late, 'minute')} late with the ${first!.planned}, and ${span(several.late, 'minute')} late with the ${several.planned}. New minutes came up on ${fresh === rest.length ? 'all' : `${fresh} of the`} ${rest.length} flights after the first.` },
    { ask: 'Does the record always know?', script: goTo(unknown),
      answer: () => `No. Here it does not say where most of the delay began. That is so for ${number(answers.unknown)} of the ${number(lateOnes.length)} late flights.` },
  ];
}
