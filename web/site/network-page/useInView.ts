import { useEffect, useRef } from 'react';

/** For a mark you draw yourself. The chart moves the map for the keyboard, and with this the page moves too: the mark comes to rest above the bar. */
export function useInView(focused: boolean) {
  const mark = useRef<SVGGElement>(null);
  useEffect(() => { if (focused) mark.current!.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [focused]);
  return { ref: mark, 'data-here': focused || undefined };
}
