import { useLayoutEffect, useRef, useState } from 'react';
import type { ScreenChart } from 'vizfootprint-ui/screen';
import { connectScreen, useScreen, type Read } from './useScreen.js';

/** Own one chart's screen for the life of the page. An edit, resize or style change retires the old point. */
export function useMeasuredPlot(
  view: ScreenChart,
  rows: readonly object[],
  style: string,
  label: string,
  value?: number | null,
) {
  const frame = usePlotFrame(view);
  return { ...frame, ...usePlotActions(frame, rows, { style, label, value }) };
}

export function usePlotFrame(view: ScreenChart) {
  const [connection] = useState(() => connectScreen(view.viewId, [view]));
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    observer.observe(box.current!);
    return () => {
      observer.disconnect();
      connection.close();
    };
  }, [connection]);
  return { connection, box, width };
}

interface PlotAction {
  style: string;
  label: string;
  value?: number | null;
  enabled?: boolean;
  /** An assistant can point elsewhere without changing the selected mark. */
  selection?: string;
}

/** Calculate geometry at the measured width before reading the committed marks. */
export function usePlotActions(
  { connection, box, width }: ReturnType<typeof usePlotFrame>,
  rows: readonly object[],
  { style, label, value, enabled = true, selection = label }: PlotAction,
) {
  const [attempt, setAttempt] = useState<{ picture: Read; label: string; shown?: number }>();
  const { read, missing } = useScreen(connection, rows, selection, enabled ? width : 0, style);
  const active = attempt?.picture === read && attempt?.label === label ? attempt : undefined;
  const busy = active && active.shown === undefined;
  const ready = value != null && read?.picture.marks.some((mark) => mark.label === label && mark.measure === value);
  async function point() {
    if (!read || !ready || busy) return;
    setAttempt({ picture: read, label });
    box.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    await new Promise(requestAnimationFrame);
    setAttempt({ picture: read, label, shown: await read.point(label).catch(() => 0) });
  }
  return { read, missing, active, busy, ready, point, resetPoint: () => setAttempt(undefined) };
}
