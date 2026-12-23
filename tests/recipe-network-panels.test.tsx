// @vitest-environment jsdom
/** What stands beside the café's map, when an answer comes late or not at all, and when there is nothing to press. */
import { act, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it } from 'vitest';
import type { SessionViewState } from 'vizfootprint/ui';
import { Ask } from '../web/site/network-page/Ask';
import { Faults } from '../web/site/recipes/network/panels';
import type { Cafe } from '../web/site/recipes/network/session';
import { faults, type Fault } from '../web/site/recipes/network/shop';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const done: (() => void)[] = [];
afterEach(() => { for (const undo of done.splice(0)) undo(); });

function page() {
  const host = document.body.appendChild(document.createElement('div')), root = createRoot(host);
  done.push(() => { act(() => root.unmount()); host.remove(); });
  return { host, show: (element: ReactElement) => act(async () => root.render(element)) };
}

it('lists the faults of the last question, says it when they cannot be read, and never calls that "no open fault"', async () => {
  const asked: { readonly answer: (list: readonly Fault[]) => void; readonly fail: () => void }[] = [];
  const cafe = { openFaults: () => new Promise<readonly Fault[]>((answer, fail) => { asked.push({ answer, fail: () => fail(new Error('refused')) }); }) } as unknown as Cafe;
  const { host, show } = page();
  const at = (where: string) => show(<Faults cafe={cafe} state={{ selections: [] } as unknown as SessionViewState} where={where} />);
  const says = () => [host.querySelector('h2')?.textContent, host.querySelectorAll('li').length];

  await at('Kitchen');
  expect(says()).toEqual([undefined, 0]);
  await act(async () => asked[0]!.answer([]));
  expect(says()).toEqual(['No open fault: Kitchen', 0]);

  await at('Stores');
  await at('Counter');
  await act(async () => asked[2]!.answer(faults.slice(0, 1)));
  // the answer for Stores comes after the one for Counter
  await act(async () => asked[1]!.answer(faults.slice(0, 2)));
  expect(says()).toEqual(['1 open fault: Counter', 1]);

  await at('Bakery');
  await act(async () => asked[3]!.fail());
  expect(says()).toEqual(['The faults could not be read.', 0]);
});

it('keeps the keyboard on a button that has nothing to press, and says that it is off', async () => {
  const { host, show } = page();
  let presses = 0;
  const button = (off: boolean) => show(<Ask off={off} onPress={() => { presses++; }}>← Back</Ask>);
  await button(false);
  const back = host.querySelector('button')!;
  back.focus();
  act(() => back.click());
  await button(true);
  act(() => back.click());
  expect([presses, back.getAttribute('aria-disabled'), document.activeElement === back]).toEqual([1, 'true', true]);
});
