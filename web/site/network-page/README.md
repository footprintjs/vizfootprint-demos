# What the pages about a network share

Four pages use these files: [what comes with one install](../install/README.md),
[why was this flight late](../flights/README.md),
[one bad batch](../recipes/recall/README.md) and
[the café](../recipes/network/README.md). Each brings its own tables, its own
map and its own words. What is the same for all of them is here.

| file | one job |
|---|---|
| [`steps.ts`](steps.ts) | reads a step: what was picked or followed on a map, and the step before it |
| [`History.tsx`](History.tsx) | **Back** and **Forward** under the map, and the list of steps beside it |
| [`Ask.tsx`](Ask.tsx) | a button that says when there is nothing to press, and keeps the keyboard then |
| [`agent.ts`](agent.ts) | runs a script of presses with an arrow on the map. A person comes first |
| [`useAsked.ts`](useAsked.ts) | which question the agent works on, and the answer it came back with |
| [`Stop.tsx`](Stop.tsx) | the button that ends the agent's turn, and does not vanish from under the keyboard |
| [`useRoom.ts`](useRoom.ts) | how much room the map has, and how large the letters are that a person asked for |
| [`useWidth.ts`](useWidth.ts) | how wide a card is, for the chart in it |
| [`useLarger.ts`](useLarger.ts) | says when the map is larger than its frame |
| [`useCentre.ts`](useCentre.ts) | then brings the thing in question to the middle of the frame |
| [`keyboard.ts`](keyboard.ts) | brings what the keyboard is on into view, above the bar |
| [`KeyboardHere.tsx`](KeyboardHere.tsx) | the same for a map whose boxes the library draws |
| [`useInView.ts`](useInView.ts) | the same for a box that a page draws |
| [`look.css`](look.css) | colours for light, dark and forced themes, the map, the bar under it and the history |

## A page of your own

- Put `#map` with the class `map` around the chart, and the element with the class
  `bar` under it. `useRoom` gives you a `ref` for each, and one for the element
  with the class `rem`, which is as wide as five letters.
- Give `History` a function from a step to its words.
- Give `scriptedAgent` a function that says on which chart a press is shown. A
  script is a list of presses, each with its reason:
  `await press({ viewId, field, value, intent })`.
