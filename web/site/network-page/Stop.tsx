import { useState } from 'react';
import { Ask } from './Ask';

/** Ends the turn of the agent. It goes when there is nothing to stop, only not from under the keyboard: there it stays until the keyboard leaves it. */
export function Stop({ on, onPress }: { readonly on: boolean; readonly onPress: () => unknown }) {
  const [under, setUnder] = useState(false);
  if (!on && !under) return null;
  return <span onFocus={({ target }) => setUnder(target.matches(':focus-visible'))} onBlur={() => setUnder(false)}><Ask off={!on} onPress={onPress}>Stop</Ask></span>;
}
