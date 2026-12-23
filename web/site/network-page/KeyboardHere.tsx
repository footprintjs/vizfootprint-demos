import { useEffect, useState, type ReactNode } from 'react';
import { showKeyboard } from './keyboard';

/** Around a map of the library. The chart moves its own frame for the keyboard, so the page only has to show the whole of that frame. */
export function KeyboardHere({ className, height, children }: { readonly className?: string; readonly height: number; readonly children: ReactNode }) {
  const [here, setHere] = useState(false);
  useEffect(() => { showKeyboard(); }, [here, height]);
  return <div className={className} data-here={here || undefined} onKeyUp={() => { setHere(true); showKeyboard(); }} onPointerDown={() => setHere(false)} onBlur={() => setHere(false)}>{children}</div>;
}
