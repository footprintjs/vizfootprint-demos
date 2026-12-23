# What comes with one install

[Open the page](https://footprintjs.github.io/vizfootprint-demos/install/).
You ask npm for `axios`, and 26 packages arrive. The page answers three questions
about them on a map: why is this one here, which one takes the most room, and
which one is the oldest.

A box holds what is **only there because of it**. `form-data +19` means that 19
other packages would not have come without `form-data`. Press a box to open it.
What is joined to it from outside stands at the edge, with a dashed border.
The path above the map leads back out. Press a year, and the boxes that hold a
package from that year are lit.

The three buttons above the map start a scripted agent. No model is called. It
goes to the answer with the presses a person would make, an arrow shows each one,
and every step is in the history with the name of who made it. Press a box or a
year, step back or press **Stop**, and its turn is over: a person comes first.

With the keyboard, press Tab to reach the map. The arrow keys move along the
lines. Enter opens a box or picks a package, Alt and Up (Option on a Mac) goes one
map up, and Delete lets go.

## How it is built

| file | one job |
|---|---|
| [`packages.ts`](packages.ts) | the tables, made from [`data/npm/axios.json`](../../../data/npm/README.md): packages, needs, and the places on the map |
| [`holds.ts`](holds.ts) | which package is only there because of which |
| [`session.ts`](session.ts) | the one session: its tables, how they are joined, and what a press does |
| [`PackageMap.tsx`](PackageMap.tsx) | the map: `VizNetwork` with boxes to open, and a bar for the share of the room |
| [`panels.tsx`](panels.tsx) | the facts of one package, and the years |
| [`guide.ts`](guide.ts) | the three questions, and the presses that lead to each answer |
| [`words.ts`](words.ts) | what the page says, made from the tables and the record |
| [`../network-page/`](../network-page/README.md) | what this page shares with the other pages about a network |

Everything comes from the public doors of the library. The page needs no key and
no model, and asks the network for nothing. Reloading starts a new session.

- **What holds what is worked out, not written down.** One package holds another
  when every way to it leads through the first one. Graph books call this a
  dominator tree. [`holds.ts`](holds.ts) leaves out one package after the other and
  looks at what no longer comes.
- **The library places the boxes.** It counts the lines that are not on the open
  map, and those that run behind a box, and says so above the map.
- **A size that nobody states stays unknown.** The registry gives none for two of
  the packages. Their boxes say so, and a sum with one of them in it says "or more".
  The largest package is the largest of those that state a size, and the answer says so.
- **Another package:** `npm run data:npm -- express` writes `data/npm/express.json`.
  Read that file in [`packages.ts`](packages.ts) instead, and name one of its
  packages in the first question of [`guide.ts`](guide.ts).

## Run it

After [setup](../../../README.md#run-it), run these commands from the demo root.

```sh
npm run install:page
npm run install:check
npm test -- tests/install.test.ts
```

The first one writes the page as one file, `dist/install/index.html`.
