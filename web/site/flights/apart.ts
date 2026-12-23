export interface Point { readonly x: number; readonly y: number }

/**
 * Dots that would cover each other come to stand side by side, as near as they can to where they belong. Maps drawn
 * this way are called Dorling cartograms. The smaller one gives way more, and what is alone does not move.
 */
export function apart(at: readonly Point[], radii: readonly number[], gap: number): readonly Point[] {
  const places = at.map(({ x, y }) => ({ x, y }));
  for (let turn = 0, moved = true; moved && turn < 500; turn++) {
    moved = false;
    for (let i = 0; i < places.length; i++) for (let j = i + 1; j < places.length; j++) {
      const [a, b] = [places[i]!, places[j]!], [dx, dy] = [b.x - a.x, b.y - a.y], need = radii[i]! + radii[j]! + gap;
      if (Math.abs(dx) >= need || Math.abs(dy) >= need) continue;
      const far = Math.hypot(dx, dy);
      if (far > need - 0.01) continue;
      const [ux, uy] = far > 0 ? [dx / far, dy / far] : [1, 0], push = need - far, share = radii[j]! ** 2 / (radii[i]! ** 2 + radii[j]! ** 2);
      a.x -= ux * push * share; a.y -= uy * push * share;
      b.x += ux * push * (1 - share); b.y += uy * push * (1 - share);
      moved = true;
    }
  }
  return places;
}
