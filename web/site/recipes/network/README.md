# Follow a network

[Open the page](https://footprintjs.github.io/vizfootprint-demos/recipes/network/).
An invented café has 23 things and 30 lines that say what supplies what.
The page asks three questions of the same network. Each has its own address.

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

The code beside the map in steps 2 and 3 is the file that runs, read when the
page is built.

With the keyboard, press Tab to reach the map. The arrow keys move along the
lines. Enter picks, Alt and Enter (Option on a Mac) asks what a thing reaches,
and Delete lets go.

## How it is built

| file | one job |
|---|---|
| [`shop.ts`](shop.ts) | the two tables: things, and lines between them |
| [`session.ts`](session.ts) | the session: a map with two layers, and what a press does |
| [`places/`](places/) | one file for each arrangement |
| [`plan.ts`](plan.ts) | from places to pixels, with the lines led around the boxes |
| [`ChartMap.tsx`](ChartMap.tsx) | steps 1 and 2: `VizNetwork` with this page's own boxes and lines |
| [`OwnMap.tsx`](OwnMap.tsx) | step 3: `networkSurface` finds the press, moves with the keys and says the words |
| [`drawings/`](drawings/) | one file for each tool. It only paints |
| [`words.ts`](words.ts) | what the page says, made from the record |
| [`steps.tsx`](steps.tsx) | the three steps: address, question, what to try and what to look at |

Everything comes from the public doors of the library. The page needs no key
and no model, and asks the network for nothing. Reloading starts a new session.

- **Your own arrangement.** Write a function from the things to an `x` and a `y`
  for each, like [`places/clock.ts`](places/clock.ts), and name it in
  [`places/index.ts`](places/index.ts).
- **Your own tool.** Return an element and a `paint` function, like
  [`drawings/d3.ts`](drawings/d3.ts), and name it in
  [`drawings/index.ts`](drawings/index.ts).

A map may have to run a line behind a box. The page counts those lines and
says so above the map.

## Run it

After [setup](../../../../README.md#run-it), run these commands from the demo root.

```sh
npm run network:page
npm run network:check
```

Open `dist/network/index.html` directly or run `SITE_BASE=/ npm run site:dev` and
open `/recipes/network/`. The [browser check](../../../../scripts/network-browser.mjs)
walks the three steps by pointer and by keys, at the width of a desk and of a
phone. The [unit tests](../../../../tests/recipe-network.test.ts) follow every
line without the library and compare the answers.
