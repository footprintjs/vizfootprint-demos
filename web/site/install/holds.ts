/**
 * What is only there because of what. One package holds another when every way to it, from the one you asked for, leads
 * through it: leave the holder out, and the other one does not come either. Graph books call this a dominator tree.
 */
export type Need = readonly [from: string, to: string];

/** All that comes when `first` is installed, as it would be if nothing needed `without`. */
export function comesWith(first: string, needs: readonly Need[], without?: string): ReadonlySet<string> {
  const found = new Set([first]);
  for (const one of found) for (const [from, to] of needs) if (from === one && to !== without) found.add(to);
  return found;
}

/** For each package the ones that hold it, outermost first. The one you asked for holds them all, so nobody names it. */
export function holdersOf(first: string, needs: readonly Need[]): ReadonlyMap<string, readonly string[]> {
  const all = [...comesWith(first, needs)];
  const holders = new Map<string, string[]>(all.map((name) => [name, []]));
  for (const one of all) {
    if (one === first) continue;
    const left = comesWith(first, needs, one);
    for (const name of all) if (name !== one && !left.has(name)) holders.get(name)!.push(one);
  }
  // of two that hold the same package, one holds the other: the inner one has more holders of its own
  for (const list of holders.values()) list.sort((a, b) => holders.get(a)!.length - holders.get(b)!.length);
  return holders;
}
