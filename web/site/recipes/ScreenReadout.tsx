import type { Read } from './useScreen.js';

export function ScreenReadout({ read, missing }: { read?: Read; missing: boolean }) {
  return <details className="context">
    <summary><strong>Screen context</strong><span>{read ? read.picture.marks.length + ' marks' : missing ? 'Unavailable' : 'Reading…'}</span></summary>
    <p>The renderer places each dot. The shared screen tool reads the mounted dots and points to one without changing selection. No model is called.</p>
    <pre tabIndex={0}>{read && JSON.stringify({ measurements: read.packet, description: read.structure }, null, 2)}</pre>
  </details>;
}
