/** A drawing of your own. The library finds what was pressed, moves with the keys and says the words. The tool only paints. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SessionViewState } from 'vizfootprint/ui';
import { networkSelected, networkSurface, type NetworkSurface, type NetworkSurfaceState } from 'vizfootprint/ui/binding';
import { held, selectionsFor } from '../../network-page/steps';
import type { Drawing } from './drawings/contract';
import { network, type Plan } from './plan';
import { views, type Cafe } from './session';
import { columns, ends } from './shop';

/** What was said last, and the step of the history it was said at. */
export interface Said {
  readonly words: string;
  readonly step: SessionViewState['cursor'];
}
const IDLE: NetworkSurfaceState = { pointed: undefined, focused: undefined, area: [] };

/** How a mark stands, as the class names both tools paint by. */
function lookOf(state: SessionViewState, frame: Parameters<typeof networkSelected>[0], { pointed, focused }: NetworkSurfaceState) {
  const selected = networkSelected(frame);
  const { walk } = held(state.selections, views.edges);
  return (mark: Parameters<typeof selected>[0]) => {
    const at = 'edge' in mark ? { edge: mark.edge } : { node: mark.node };
    const is = (other: typeof focused) => !!other && ('edge' in at ? 'edge' in other && other.edge === at.edge : 'node' in other && other.node === at.node);
    const reached = 'node' in at && walk?.ids.includes(String(mark.key));
    const stands = selected(mark) ? 'chosen' : reached ? 'reached' : walk ? 'faded' : '';
    return [stands, is(pointed) && 'pointed', is(focused) && 'focused'].filter(Boolean).join(' ');
  };
}

export function OwnMap({ cafe, state, plan, draw, title, asked, say }: {
  readonly cafe: Cafe; readonly state: SessionViewState; readonly plan: Plan; readonly draw: () => Drawing; readonly title: string; readonly asked: string | undefined; readonly say: (said: Said | undefined) => void;
}) {
  const parent = useRef<HTMLDivElement>(null);
  const mounted = useRef<{ readonly drawing: Drawing; readonly surface: NetworkSurface }>();
  const [marks, onState] = useState(IDLE);
  const [, repaint] = useState(0);

  useLayoutEffect(() => {
    const drawing = draw();
    parent.current!.append(drawing.element);
    const surface = networkSurface(drawing.element, {
      label: title, onState,
      // the words hold for the step they were said at
      say: (words) => say({ words, step: cafe.view.getState().cursor }),
      // Alt and a press asks the question of the button "What this reaches"
      act: async (gesture, picture) => {
        const answer = await cafe.act(gesture.kind === 'walk' ? { ...gesture, walk: { derivation: 'downstream' } } : gesture, picture);
        await cafe.view.refresh(); // what became of it is said after this
        return answer;
      },
      sink: undefined, // no assistant reads this page
    });
    mounted.current = { drawing, surface };
    return () => { surface.dispose(); drawing.element.remove(); say(undefined); };
  }, [cafe, draw, title, say]);

  // a canvas keeps the colours it was painted with, so it is painted again when the theme changes
  useEffect(() => {
    const stop = new AbortController();
    for (const query of ['(prefers-color-scheme: dark)', '(forced-colors: active)']) {
      matchMedia(query).addEventListener('change', () => repaint((n) => n + 1), { signal: stop.signal });
    }
    return () => stop.abort();
  }, []);

  useLayoutEffect(() => {
    const { drawing, surface } = mounted.current!;
    const frame = { network, picture: plan.picture, columns, labels: ends, title, ...selectionsFor(state, views) };
    drawing.paint({ picture: plan.picture, width: plan.width, height: plan.height, box: plan.box, look: lookOf(state, frame, marks) });
    surface.show(frame);
  });

  // the map may be wider than a phone: bring the mark the keyboard is on into view
  const { focused } = marks;
  const at = focused && ('node' in focused
    ? plan.picture.nodes.find(({ node }) => node === focused.node)
    : plan.picture.edges.find(({ edge }) => edge === focused.edge)?.middle);
  const spot = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (at) spot.current!.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [at]);

  const over = ({ x, y }: { readonly x: number; readonly y: number }) => ({ left: x, top: y, width: plan.box.width, height: plan.box.height });
  const question = plan.picture.nodes.find(({ key }) => key === asked);
  return <div className="room">
    <div className="map" ref={parent} style={{ width: plan.width }}>
      {question && <span data-asked className="spot" style={over(question)} />}
      {at && <span ref={spot} data-here className="spot" style={over(at)} />}
    </div>
  </div>;
}
