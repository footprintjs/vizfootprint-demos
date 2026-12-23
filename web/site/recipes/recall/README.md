# One bad batch. Who got it?

[Open the page](https://footprintjs.github.io/vizfootprint-demos/recipes/recall/).
An invented salad maker has 4 fields, 3 kitchens, 3 trucks and 8 shops. Guests
fell sick at two of the shops. Where does it come from, and who else got it?

1. Press **Station**. Everything that leads there is lit.
2. Press **School**. Each place on the way to a shop with sick guests now says so:
   `1 of 2`, or `2 of 2` for the one that leads to both.
3. Press **River field**. Its lettuce reaches six shops. Two of them know already,
   and the chart shows how many boxes are still on each shelf.

A press asks one question: at a shop what leads there, at every other place who
gets what it sends. **What leads here** and **Who gets it** turn the question
round. A bar of the chart under the map asks about its shop too. The same press
again lets go. Each question is one step, so **Back** and **Forward** move between
the answers, and the marks come and go with them.

The two buttons above the map start a scripted agent. No model is called. It
presses the same places, an arrow shows each press, and every step is in the
history with the name of who made it. It asks only what was not asked yet. Press
a place, step back or press **Stop**, and its turn is over: a person comes first.

With the keyboard, press Tab to reach the map. The arrow keys move along the
lines, Enter asks, Alt and Enter (Option on a Mac) asks what leads to a place,
and Delete lets go.

## How it is built

| file | one job |
|---|---|
| [`chain.ts`](chain.ts) | the data: places, the lines between them, and the shops with sick guests |
| [`session.ts`](session.ts) | the one session: its tables, how they are joined, and what a press asks |
| [`found.ts`](found.ts) | what was found so far, read from the history |
| [`words.ts`](words.ts) | what the page says, made from the data and the record |
| [`columnLayout.ts`](columnLayout.ts) | where each place stands: a column for each kind |
| [`sizes.ts`](sizes.ts) | how large a place is in the room there is |
| [`ChainMap.tsx`](ChainMap.tsx) | the map: `VizNetwork` with places and lines of this page's own |
| [`pictures.tsx`](pictures.tsx) | a small picture for each kind of place |
| [`panels.tsx`](panels.tsx) | where it comes from, and the boxes still on the shelf |
| [`guide.ts`](guide.ts) | the two questions, and the presses that lead to each answer |
| [`../../network-page/`](../../network-page/README.md) | what this page shares with the other pages about a network |

Everything comes from the public doors of the library. The page needs no key and
no model, and asks the network for nothing. Reloading starts a new session.

- **The library follows the lines.** A walk upstream finds everything that leads
  to a place, a walk downstream everything it leads to. The page only draws them.
- **The marks are read, not kept.** [`found.ts`](found.ts) goes through the
  history up to the step on the screen and reads the walks in it. So a step back
  takes its marks with it.
- **It says where to look first, and no more.** A place that leads to every sick
  guest is a reason to test it. Only a test can prove it, and the page says that.
- **Your own chain.** Change the two tables in [`chain.ts`](chain.ts), and the map and
  the walks follow. The sentences in [`words.ts`](words.ts) tell this story: two shops
  with sick guests, and one field on both lists.

## Run it

After [setup](../../../../README.md#run-it), run these commands from the demo root.

```sh
npm run recall:page
npm run recall:check
npm test -- tests/recall.test.ts
```

The first one writes the page as one file, `dist/recall/index.html`. The
[browser check](../../../../scripts/recall-browser.mjs) walks it by pointer, by
keys and with the agent, on a desk and on a phone. The
[unit tests](../../../../tests/recall.test.ts) follow every line from every place
without the library and compare the answers.
