import type { ReactNode } from 'react';

/** A button that says when there is nothing to press, and stays under the keyboard. A `disabled` one would drop the focus. */
export function Ask({ off, pressed, onPress, children }: { readonly off?: boolean; readonly pressed?: boolean; readonly onPress: () => unknown; readonly children: ReactNode }) {
  return <button type="button" aria-disabled={off || undefined} aria-pressed={pressed} onClick={() => { if (!off) void onPress(); }}>{children}</button>;
}
