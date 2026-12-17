# Three ways to compose the same year of sales

Open **Chart recipes** from the gallery. Click a month or choose it in the
inspector. Each click of **+** or **−** changes current sales by $3,000.
The same month and edits carry across the three views. Reset restores the
original year. All amounts are synthetic, in thousands of USD.

| View | How to build it | Try it |
| --- | --- | --- |
| [Sales trend](trend/index.tsx) | Put a bar and a line on one frame. Form [trailing windows](trend/monthly.ts) only after three consecutive observations. | In August add $3k. Sales go from $117k to $120k and the average from $110k to $111k. The September and October averages also change. |
| [Year over year](compare/index.tsx) | Use the union of the two series for the y scale. Draw the prior year with a dashed line. | Keep August selected. Its prior year stays at $96k. Preview another month by hovering. |
| [Variance](variance/index.tsx) | On a numeric horizontal scale, draw a stem from zero and an arrow ending at actual minus goal. Use a diamond for zero. | Before editing, August is exactly on goal. Switch the vertical guide to +$5k. The line moves while the measured values stay fixed. |

See also [eight custom sales views](custom/README.md), [four range charts](ranges/README.md) and [candles with independent guide measurements](prices/PriceChart.tsx).

## Reference lines

On the two shared frames, **Mean** and **Median** apply to all valid
current-year sales, independent of the inspected month. The initial mean
is $113k and the median is $106.5k. [The calculation](guides.ts) excludes
missing and invalid values and includes measured zeroes. Pass its result
to the frame as `domain.yTarget`. VizFootprint places the horizontal line
and caption on the data scale. The frame title names the statistic. The
numeric guide is not an observation or a separate agent measurement.

The variance example uses `<Rule value={5} label="Threshold" />` inside
`Plot`. Its x axis is the magnitude of a difference. A monthly line chart
uses month names on x, so the number 5 has a different meaning there.

## How a point reaches the chart

[The receiver](screen.ts) grants each layer its own address and accepts both
the description and measurement packets before acknowledging a turn.
[The subscription](useScreen.ts) waits for the committed chart. The **Screen
context** section shows the packets that were actually applied. A new chart
starts a new read. A changed sales figure refreshes its dependent values.

**Show on chart** resolves the selected month against those live measurements
and requests a single point or an ordered pair. The library verifies the
targets and draws the cursor. The example runs locally without a model. An
app connecting a model must still authorize the viewer, bind each history to
its scope and decline stale or unavailable marks.

## Run and test

Follow the [repository setup](../../../README.md#run-it) to build the linked VizFootprint checkout. Then run
`npm run site:build` to include the three lazy imports in the static gallery.
For a portable copy use `npm run recipes:page`. That build inlines the same
code and styles in `dist/recipes/index.html` so the file opens offline.

Run `npm test -- --project unit tests/recipe-` for the component checks.
With Playwright Chromium installed, run `npm run recipes:check` after building
the portable file. It verifies chart values, pointer positions, the guide
settings and the persistence of edits across views at two viewport sizes.
