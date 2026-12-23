/** Three questions a scripted agent answers on the charts, with the presses a person would make. */
import type { Script } from '../network-page/agent';
import type { Question } from '../network-page/useAsked';
import { boxesOf, LEVELS } from './packages';
import { map, YEARS, type Install } from './session';
import { answers, largest, oldest } from './words';

const WHY = 'math-intrinsics';

export function questionsOn({ maps, view }: Install): readonly Question[] {
  /** From box to box until the package is on the map. Then it presses the package. */
  const goTo = (name: string, intent: string): Script => async (press) => {
    const way = boxesOf(name), now = maps.getState(), open = now.status === 'ready' ? now.map.path.map(String) : [];
    const known = open.every((box, i) => box === way[i]) ? open.length : 0;
    const own = view.getState().selections.find(({ viewId, value }) => viewId === map.nodes && value !== null);
    // out of a box that is not on the way
    if (own && open.length > known) await press({ viewId: map.nodes, field: own.field!, value: null, intent: 'begin at the first map' });
    for (const [i, box] of way.entries()) {
      if (i >= known) await press({ viewId: map.nodes, field: LEVELS[i]!, value: box, intent: `${name} is in there` });
    }
    await press({ viewId: map.nodes, field: 'place', value: name, intent });
  };
  return [
    { ask: `Why is ${WHY} here?`, answer: () => answers.why(WHY), script: goTo(WHY, 'this is the one') },
    { ask: 'What takes the most room, after axios itself?', answer: answers.room, script: (press) => goTo(largest().name, 'the largest that states a size')(press) },
    { ask: 'Which one is the oldest?', answer: answers.oldest, script: async (press) => {
      const { name, year } = oldest();
      await press({ viewId: YEARS, field: 'year', value: year, intent: 'the first year with a package' });
      await goTo(name, 'the only one of that year')(press);
    } },
  ];
}
