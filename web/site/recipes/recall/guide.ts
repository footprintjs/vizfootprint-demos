/** Two questions a scripted agent answers on the map, with the presses a person would make. */
import type { Press } from '../../network-page/agent';
import type { Question } from '../../network-page/useAsked';
import { map, reports } from './chain';
import { foundBy, suspects, walkNow } from './found';
import { questionOf, type Recall } from './session';
import { nowWords } from './words';

const asks = (place: string, intent: string): Press => ({ viewId: map.edges, field: 'from', seed: place, walk: { derivation: questionOf(place) }, intent });

export function questionsOn({ view }: Recall): readonly Question[] {
  const [found, on] = [() => foundBy(view.getState()), () => walkNow(view.getState())?.seed];
  const answer = () => nowWords(walkNow(view.getState()), found());
  /** The reports nobody traced yet, or the last one once more, so that its answer is on the map. */
  const trace = async (press: (one: Press) => Promise<void>) => {
    const left = reports.filter((report) => !found().has(report));
    for (const report of left.length || reports.includes(on() ?? '') ? left : reports.slice(-1)) await press(asks(report, 'guests are sick there'));
  };
  return [
    { ask: 'Where does it come from?', answer, script: trace },
    { ask: 'Who else got it?', answer, script: async (press) => {
      if (!suspects(found())) await trace(press);
      for (const { place } of suspects(found())!) if (on() !== place) await press(asks(place, 'it leads to every report'));
    } },
  ];
}
