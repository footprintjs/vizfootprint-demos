# Why was this flight late?

[Open the page](https://footprintjs.github.io/vizfootprint-demos/flights/).
On Monday, 6 July 2026, 6,859 flights in the United States came in 15 minutes
late or more, and 4,107 of them lost time because their plane came in late. The
page walks back from such a flight, through the day of its plane, to where the
delay began. Flights that had to land somewhere else first are not among them.

1. Press an airport on the map, or choose it by its name. Then press a time of
   day. The list holds the flights that are left.
2. Press a flight. The map shows the way its plane flew, with a number for each
   flight. Beside it stands the day of that plane: how late each flight was, how
   much of that came with the plane, and what was new.
3. Press another flight of the same plane, or ask **What came after it?**

The record does not always say where a delay began. Then the page says that, and why.

The three buttons above the map start a scripted agent. No model is called. It
goes to the answer with the presses a person would make, an arrow shows each one,
and every step is in the history with the name of who made it. Press something
yourself, step back or press **Stop**, and its turn is over: a person comes first.

With the keyboard, press Tab to reach the map. The arrow keys move along the
lines, Enter picks an airport or asks about a flight, and Delete lets go.

## What the record says, and what this page works out

For each flight that comes in 15 minutes late or more the airline writes down how
many minutes came from what. One of the five answers is "the plane came in late".
**It does not write down which flight that was, or where those minutes began.** The
page works that out in three steps.

1. **Which flight came before.** It is the last one the same plane really flew before
   this one. On a bad day that is not always the one before it in the plan.
   [`before.mjs`](../../../data/flights/README.md) goes by the times each flight left,
   in the record of the whole month. A flight that has to land somewhere else may go on
   with another plane. If this plane flew only a part of it, the walk back ends there.
2. **Whether it can be the one.** It must have ended where this one begins, and come in
   no more than two hours before this one was to leave. A plane that came in earlier
   was there in time. If this flight had to wait for it after all, it most likely flew
   something in between that the record does not hold, like a flight to another country.
   And it must have been late enough: a flight that was on time cannot make
   the next one late, and one that was 46 minutes late cannot hand on 101. Airlines count
   these minutes in ways of their own, so up to 14 more may go on.
   [`flights.ts`](flights.ts) holds this rule. The file has 4,198 flights whose plane
   came in late, and for 3,357 of them it believes the flight before.
3. **Where most of the delay began.** Between two flights a plane makes up time, and the
   record does not say which minutes those were. So [`origin.ts`](origin.ts) names a
   flight only if it brought more than half of the delay, whichever minutes the plane
   made up. And it says "bit by bit" only if no flight can have brought more than half.

That gives four answers. For the 6,859 late flights, most of the delay began

| flights | where |
|---|---|
| 3,930 | on that flight itself |
| 1,295 | on an earlier flight of the same plane |
| 94 | on no single one: it came bit by bit, on several flights |
| 1,540 | where the record does not say |

In 1,083 of the last ones the walk back comes to a flight where the record stops, and
half of the delay or more can be from before it. There the flight before cannot be the
one, or this plane flew only a part of it, or no reason is kept: there is none for a
flight less than 15 minutes late, and none for one that had to land somewhere else first. In 310 it matters which minutes the plane
made up. And in 147 the record does not say where some of the minutes are from, and those
make the difference.

A reason is what the airline wrote down. It is no proof.

## How it is built

| file | one job |
|---|---|
| [`flights.ts`](flights.ts) | the tables, made from [`data/flights/`](../../../data/flights/README.md): flights, airports, and which flight handed its delay on to which |
| [`chain.ts`](chain.ts) | the day of one plane, the walk back, and why it goes no further |
| [`origin.ts`](origin.ts) | where most of the minutes of a flight began, and when the record does not say it |
| [`session.ts`](session.ts) | the one session: its tables, how they are joined, and what a press asks |
| [`words.ts`](words.ts) | what the page says, made from the tables and the record |
| [`Page.tsx`](Page.tsx) | the page: the question, the buttons, the map, and the list or the day of a plane beside it |
| [`DayMap.tsx`](DayMap.tsx) | the map: `VizNetwork` on a drawing of the country, and the way of one plane over it |
| [`country.ts`](country.ts) | where each airport stands at a size, and the lines |
| [`apart.ts`](apart.ts) | moves dots that would cover each other until they stand side by side |
| [`labels.ts`](labels.ts) | which airports get their name on the map, and where |
| [`Find.tsx`](Find.tsx), [`From.tsx`](From.tsx) | the ways to a flight: the airport, the time of day and the list |
| [`PlaneDay.tsx`](PlaneDay.tsx), [`Row.tsx`](Row.tsx) | the day of one plane: a second `VizNetwork`, with a row for each flight |
| [`rows.ts`](rows.ts) | how many lines the words of a row take at its width |
| [`panels.tsx`](panels.tsx) | how far the record can answer, and what its words mean |
| [`guide.ts`](guide.ts) | the three questions, and the presses that lead to each answer |
| [`../network-page/`](../network-page/README.md) | what this page shares with the other pages about a network |

Everything comes from the public doors of the library. The page needs no key and
no model, and asks the network for nothing. Reloading starts a new session.

- **The library follows the plane.** The page gives it the pairs as a table. A walk
  upstream finds the flights before, a walk downstream the ones after.
- **Dots are moved, but only as far as they have to.** The area of a dot stands for
  its late flights, and around New York the dots would cover each other. So they
  stand side by side, near where they belong. Maps like this are called Dorling
  cartograms. On a map 704 pixels wide the farthest one is moved by 18.
- **A name that has no room is left out.** The largest airports come first, and
  each dot says its name under the pointer and to the keyboard.
- **Words take a second line** where a row has no room for them, so large letters
  stay large. With letters of the usual size the page fits windows from 280 pixels on.

## Another day

`npm run data:flights -- 2026-07-08` writes `data/flights/2026-07-08.json`. Read that
file in [`flights.ts`](flights.ts), choose the three examples in [`guide.ts`](guide.ts),
one for each answer, and change the date where the page says it, in
[`Page.tsx`](Page.tsx) and [`Find.tsx`](Find.tsx). All other numbers follow. The tests
hold those of this day, so they ask for a look. The first day of a month and the last two
do not work: a walk back needs the days around it, and the file of a month ends there.

## Run it

After [setup](../../../README.md#run-it), run these commands from the demo root.

```sh
npm run flights:page
npm run flights:check
npm test -- tests/flights
```

The first one writes the page as one file, `dist/flights/index.html`. The
[browser check](../../../scripts/flights-browser.mjs) walks it by pointer, by keys
and with the agent, on a desk and on a phone, in dark, in forced colours and with
large letters. The unit tests are in three files. [One](../../../tests/flights.test.ts)
walks back from every late flight a second time, plays its minutes one by one, and
compares the answers. [One](../../../tests/flights-page.test.tsx) counts what a person
sees, from the text at the top to the length of each bar. And
[one](../../../tests/flights-data.test.ts) makes the table of small days that were written
by hand, as the bureau writes them.
