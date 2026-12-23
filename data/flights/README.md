# One day of flights in the United States

`2026-07-06.json` holds every flight of Monday, 6 July 2026 that came in 15 minutes late or more, and the flights
of the same plane that led to it: the one before it, and so on, as long as the plane came in late. The page
[Why was this flight late?](../../web/site/flights/README.md) reads it.

| in the file | what it is |
|---|---|
| `source`, `retrievedAt` | the two files it was made from, the fingerprint of the first one, and the day they were read. So there is no `PROVENANCE.json` beside it |
| `planned`, `cancelled`, `turnedAway` | all flights of the day, those that did not fly, and those that were sent to another airport first |
| `airlines` | how many had a flight on that day |
| `airports` | code, city, the place on the drawing of the country, and how many flights left there on that day and went straight to where they should |
| `flights` | one row for each: see below |

| in a row | what it is |
|---|---|
| `plane`, `from`, `to` | the number of the plane, and the codes of the airports |
| `day`, `planned` | when it was to leave, by the clock of that airport. `0` is the day itself, `-1` the day before it, and so on |
| `late` | minutes after the plan at the other end. `null` when it never came there |
| `why` | the minutes by reason: the airline, extreme weather, the air traffic system, security, and a plane that came in late. `null` under 15 minutes, because then no reason is kept. `"turned away"` when it was sent to another airport first: none is kept for those either |
| `before` | the flight of the same plane before it, by the number of its row, from 0 on. `"none"` when the month has no earlier one. `null` when no minutes came with the plane |
| `stood` | how many minutes after that flight came in this one was to leave. Less than nothing when it came in too late for that |

## Where it comes from

[`fetch.mjs`](fetch.mjs) reads two public files, about 45 MB together, and keeps them in `raw/`, which git leaves out.

```sh
npm run data:flights                 # 2026-07-06
npm run data:flights -- 2026-07-08   # another day, into a file of its own
```

- **The flights** are from the [Bureau of Transportation Statistics](https://www.transtats.bts.gov/), the table
  "Reporting Carrier On-Time Performance (1987-present)" for July 2026. It is a work of the United States
  Government, so it has no copyright there (17 U.S.C. § 105).
- **Where the airports are** is from [OurAirports](https://ourairports.com/data/), which gives its data to the public domain.
- **The outline of the country**, `land.json`, is made by [`land.mjs`](land.mjs) from `us-atlas`, with fewer points.
  Its [licence](../geo/LICENSE-us-atlas) is ISC. [`projection.mjs`](projection.mjs) puts Puerto Rico, the Virgin
  Islands, Guam and Saipan on small maps beside it, as is usual for Alaska and Hawaii.

None of them made or checked this demo.

## What it says, and what it does not

- **`before` is worked out by the script.** The bureau's table says how many minutes a flight lost because its plane
  came in late, and not which flight that was. [`before.mjs`](before.mjs) takes the last one that the same plane really
  flew before this one, among all flights of the month so far. On a bad day planes do not fly in the order of the plan,
  so it goes by the time each flight left.
- **The clocks are worked out too.** The table has the times of each airport and names no time zone. But a flight has
  two planned times and the minutes between them, and what is left over is the difference of the two clocks.
- **It says nothing about whether that flight can explain the minutes.** Some were on time, and some ended at another
  airport. The page looks at that, and stops there.
- **It holds flights inside the United States, by the 12 airlines that report them.** Freight, private planes and
  flights to other countries are not in the table.
- **A cancelled flight has no delay.** The file has their number, and no rows for them.
- **A flight that was sent to another airport first has a delay, and no reason.** 86 of the 125 came to where they
  should in the end, all of them 15 minutes late or more. Such a flight has a row only when it led to a late one.
