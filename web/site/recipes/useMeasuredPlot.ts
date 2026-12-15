import { useLayoutEffect, useRef, useState } from 'react';
import type { ScreenChart } from 'vizfootprint-ui/screen';
import { connectScreen, useScreen, type Read } from './useScreen.js';

/** Own one chart's screen for the life of the page. An edit, resize or style change retires the old point. */
export function useMeasuredPlot(view: ScreenChart, rows: readonly object[], style: string, label: string, value?: number | null) {
  const [connection] = useState(() => connectScreen(view.viewId, [view]));
  const [attempt, setAttempt] = useState<{ picture: Read; shown?: number }>();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    observer.observe(box.current!);
    return () => { observer.disconnect(); connection.close(); };
  }, [connection]);
  const { read, missing } = useScreen(connection, rows, label, width, style);
  const active = attempt?.picture === read ? attempt : undefined;
  const busy = active && active.shown === undefined;
  const ready = value != null && read?.picture.marks.some(mark => mark.label === label && mark.measure === value);
  async function point() {
    if (!read || !ready || busy) return;
    setAttempt({ picture: read });
    box.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    await new Promise(requestAnimationFrame);
    setAttempt({ picture: read, shown: await read.point(label).catch(() => 0) });
  }
  return { box, connection, width, read, missing, active, busy, ready, point };
}
