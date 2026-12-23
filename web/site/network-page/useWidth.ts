import { useEffect, useState } from 'react';

/** How wide an element of the page is, for a chart that stands in it. */
export function useWidth(first = 320) {
  const [box, setBox] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(first);
  useEffect(() => {
    if (!box) return;
    const observer = new ResizeObserver(() => setWidth(box.clientWidth));
    observer.observe(box);
    return () => observer.disconnect();
  }, [box]);
  return [setBox, width] as const;
}
