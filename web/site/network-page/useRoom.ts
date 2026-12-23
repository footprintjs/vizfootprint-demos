import { useEffect, useRef, useState } from 'react';
import { showKeyboard } from './keyboard';
import { LEAST } from './useWidth';

/** The room there is for the map in a window, above the bar, and the size of text a person asked for: 1 is 16 pixels. */
export function useRoom() {
  const room = useRef<HTMLDivElement>(null), rem = useRef<HTMLSpanElement>(null), bar = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ readonly room: number; readonly high: number; readonly em: number }>();
  useEffect(() => {
    const measure = () => {
      const { offsetHeight } = bar.current!;
      // a page that is hidden has no room and no letters. Its map keeps the least size there is, until it comes back
      setSize({ room: Math.max(LEAST, Math.floor(room.current!.clientWidth)), high: innerHeight - offsetHeight, em: rem.current!.offsetWidth / 80 || 1 });
      // the bar stands over the end of the window, so what the keyboard is on comes to rest above it, however high it is
      document.documentElement.style.setProperty('--bar', `${offsetHeight}px`);
      showKeyboard();
    };
    const observer = new ResizeObserver(measure);
    for (const { current } of [room, rem, bar]) observer.observe(current!);
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
  return { room, rem, bar, size };
}
