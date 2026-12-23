import { useEffect, useState } from 'react';

/** Whether the map is larger than its frame, so that a person has to move it to see the rest. It looks after every drawing of the page. */
export function useLarger(): boolean {
  const [larger, setLarger] = useState(false);
  useEffect(() => {
    const frame = document.querySelector('.room, .vzf-net-scroll');
    setLarger(!!frame && (frame.scrollWidth > frame.clientWidth + 1 || frame.scrollHeight > frame.clientHeight + 1));
  });
  return larger;
}
