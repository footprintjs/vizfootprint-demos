/** The steps of this page, in order. Each has an address of its own, so another page can link to it. */
import type { ReactNode } from 'react';

export interface Step {
  /** The part after `#`. */
  readonly address: string;
  readonly name: string;
  readonly question: string;
  readonly attempt: ReactNode;
  readonly look: ReactNode;
}
export const steps = [
  {
    address: 'follow', name: 'Follow the line', question: 'The water filter stops. What else stops?',
    attempt: <>Press <b>What this reaches</b> under the map. Then press the lunch tray, and <b>What leads here</b>.</>,
    look: <>What it reaches stands out, and the rest fades. The history gains one step for each press, and <b>Back</b> returns to the step before.</>,
  },
  {
    address: 'place', name: 'Place it', question: 'Does moving things change what you found?',
    attempt: <>Press a thing, then choose another arrangement above the map.</>,
    look: <>Every box moves. What you picked stays picked, and the history gains no step.</>,
  },
  {
    address: 'draw', name: 'Draw it yourself', question: 'Can I draw it with the tool I know?',
    attempt: <>Press a thing, switch from <b>D3</b> to <b>Canvas</b>, and press another. A second press on the same thing lets it go.</>,
    look: <>Both drawings take the same presses and write to the same history. Move with the arrow keys, and both say the same words. Only the code beside the map is different.</>,
  },
] as const satisfies readonly Step[];

export const stepAt = (hash: string): (typeof steps)[number] => steps.find(({ address }) => hash === `#${address}`) ?? steps[0];
