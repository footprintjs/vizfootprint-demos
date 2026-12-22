/** Bring what the keyboard is on into view, and say if it is on anything. */
export function showKeyboard(): boolean {
  const here = document.querySelector('.map[data-here], .map [data-here]');
  here?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return !!here;
}
