# One day of flights in the United States

`2026-07-06.json` holds every flight of Monday, 6 July 2026 that came in 15 minutes late or more, and the flight
of the same plane before it. The page [Why was this flight late?](../../web/site/flights/README.md) reads it.

| in the file | what it is |
|---|---|
| `source`, `retrievedAt` | the two files it was made from, the fingerprint of the first one, and the day they were read. So there is no `PROVENANCE.json` beside it |
| `planned`, `cancelled`, `turnedAway` | all flights of the day, those that did not fly, and those that were sent to another airport |
| `airlines`, `planes` | how many of each had a flight on that day |
| `airports` | code, city, the place on the drawing of the country, and how many flights left there on that day |
| `flights` | plane, from, to, day (`0`, or `-1` for the evening before), planned time, minutes late at the other end, why, and the flight before |

`why` holds the minutes by reason: the airline, extreme weather, the air traffic system, security, and a plane that
came in late. It is `null` under 15 minutes, because then no reason is kept. All times are those of the airport.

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

- **`earlier` is worked out by the script.** The bureau's table says how many minutes a flight lost because its plane
  came in late, and not which flight that was. The script takes the last flight of the same plane before this one,
  when it ended where this one begins. If not, it says so: `none` when the plane flew no earlier flight in the two
  days, `elsewhere` when that one ended in another city, and `turned away` when it was sent to another airport.
- **It says nothing about whether that flight can explain the minutes.** Some were on time. The page looks at that,
  and stops there.
- **It looks back over two days.** A plane that stood longer has `none`.
- **It holds flights inside the United States, by the 12 airlines that report them.** Freight, private planes and
  flights to other countries are not in the table.
- **A cancelled flight has no delay**, and neither has one that was sent elsewhere. They are counted, and not kept.
