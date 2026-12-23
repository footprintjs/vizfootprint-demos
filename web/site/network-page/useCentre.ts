import { useEffect } from 'react';
import { showKeyboard } from './keyboard';

/** On a phone the thing in question may stand outside the frame of the map, and then it comes to the middle. What the keyboard is on comes first. */
export function useCentre(mark: string, when: readonly unknown[]) {
  useEffect(() => {
    const thing = document.querySelector(`.map ${mark}`);
    if (!thing || showKeyboard()) return;
    const frame = thing.closest('.room, .vzf-net-scroll')!, [at, seen] = [thing.getBoundingClientRect(), frame.getBoundingClientRect()];
    if (at.left < seen.left || at.right > seen.right) frame.scrollLeft += at.left + at.width / 2 - seen.left - seen.width / 2;
  }, when);
}
