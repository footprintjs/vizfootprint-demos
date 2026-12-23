# Follow a network

[Open the page](https://footprintjs.github.io/vizfootprint-demos/recipes/network/).
An invented café has 23 things and 30 lines that say what supplies what.
The page asks four questions of the same network. Each has its own address.

1. **[Follow the line](https://footprintjs.github.io/vizfootprint-demos/recipes/network/#follow).**
   The water filter stops. What else stops? Press **What this reaches** under
   the map. Then press the lunch tray, and **What leads here**. Each press is
   one step in the history. **Back** and **Forward** move between the steps.
2. **[Place it](https://footprintjs.github.io/vizfootprint-demos/recipes/network/#place).**
   Choose layers, a grid with one row for each department, or a small function
   that places by the clock. Every box moves. What you picked stays picked, and
   the history gains no step, because a move changes no answer.
3. **[Draw it yourself](https://footprintjs.github.io/vizfootprint-demos/recipes/network/#draw).**
   D3 and a canvas draw the same picture. Both take the same presses and keys,
   say the same words and write to the same history.
4. **[Go inside](https://footprintjs.github.io/vizfootprint-demos/recipes/network/#inside).**
   Something is broken. Where is it, and what does it touch? The map opens on six
   departments, each with its number of open faults. Press one to see the things
   in it. The departments they are joined to stand at the edge, and a press on
   one goes there. The path above the map leads back out. The list of faults
   follows what is open, and the legend picks the lines of one kind.

The code beside the map in steps 2 and 3 is the file that runs, read when the
page is built.

With the keyboard, press Tab to reach the map. The arrow keys move along the
lines. Enter picks, Alt and Enter (Option on a Mac) asks what a thing reaches,
and Delete lets go. In step 4 Enter opens a department, and Alt and Up goes one
map up.

## How it is built

| file | one job |
|---|---|
| [`shop.ts`](shop.ts) | the data: things, lines between them, departments and faults |
| [`session.ts`](session.ts) | the one session: its tables, what a press does, and what the library counts |
| [`places/`](places/) | one file for each arrangement |
| [`plan.ts`](plan.ts) | the size of a box, and the map of step 3 in pixels |
| [`ChartMap.tsx`](ChartMap.tsx) | steps 1 and 2: `VizNetwork` places the boxes, and this page draws them |
| [`OwnMap.tsx`](OwnMap.tsx) | step 3: `networkSurface` finds the press, moves with the keys and says the words |
| [`drawings/`](drawings/) | one file for each tool. It only paints |
| [`InsideMap.tsx`](InsideMap.tsx) | step 4: `VizNetwork` with its own boxes, two kinds of lines and a legend |
| [`panels.tsx`](panels.tsx) | what stands beside the map: faults, answers and code |
| [`words.ts`](words.ts) | what the page says, made from the record |
| [`steps.tsx`](steps.tsx) | the four steps: address, question, what to try and what to look at |
| [`../../network-page/`](../../network-page/README.md) | what this page shares with the other pages about a network: the history, the buttons, the room for the map and the keyboard |

Everything comes from the public doors of the library. The page needs no key
and no model, and asks the network for nothing. Reloading starts a new session.

- **One session, and a pick of its own for step 4.** A pick there opens a
  department, and departments are rows of a table that steps 1 to 3 do not read.
  So a walk from those steps stays on their map, step 4 opens on the
  departments, and all presses stand in one history.
- **Only a press is remembered.** The history holds no positions. The chart
  finds the same places again from the same rows.
- **The numbers are counted by the library.** [`session.ts`](session.ts) counts
  the open faults of each thing and adds them up in its department. The words
  about how a thing is doing are data in [`shop.ts`](shop.ts).
- **Your own arrangement.** Write a function from the boxes to an `x` and a `y`
  in pixels for each, like [`places/clock.ts`](places/clock.ts), and name it in
  [`places/index.ts`](places/index.ts).
- **Your own tool.** Return an element and a `paint` function, like
  [`drawings/d3.ts`](drawings/d3.ts), and name it in
  [`drawings/index.ts`](drawings/index.ts).

A map may have to run a line behind a box. The chart counts those lines on the
map it drew and says so above it.

## Run it

After [setup](../../../../README.md#run-it), run these commands from the demo root.

```sh
npm run network:page
npm run network:check
```

Open `dist/network/index.html` directly or run `SITE_BASE=/ npm run site:dev` and
open `/recipes/network/`. The [browser check](../../../../scripts/network-browser.mjs)
walks the four steps by pointer and by keys, at the width of a desk and of a
phone. The [unit tests](../../../../tests/recipe-network.test.ts) follow every
line without the library and compare the answers, and
[one file](../../../../tests/recipe-network-panels.test.tsx) lets an answer come
late, or not at all.
