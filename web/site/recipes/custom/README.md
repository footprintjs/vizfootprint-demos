# One week, eight views

Open **Eight custom charts** in the demo gallery. Pick a dot with a click, Enter or Space.
Switch views, change the selected amount and press **Point**. Expand **Screen context** to
see the measurements and descriptions the assistant received. Each view loads on demand.

| Example | What a dot represents |
| --- | --- |
| [Area](area.tsx) and [lollipop](lollipop.tsx) | Sales above a shared zero baseline |
| [Spline](spline.tsx) and [area spline](areaSpline.tsx) | Daily sales on a smooth line, with optional shading down to zero |
| [Waterfall](waterfall.tsx) | A day's contribution to the running total |
| [Treemap](treemap.tsx) | The sales amount behind a rectangle’s area |
| [Pie](pie.tsx) and [donut](donut.tsx) | The sales amount behind a slice’s angle |

Both smooth views use [one curve](smooth.tsx) through five equally spaced observations.
Between adjacent days it stays within their two sales amounts. The four connecting
segments are visual guides. Only the five daily dots can be selected or measured.

[MeasuredWeek](MeasuredWeek.tsx) registers one description with `useCustomChart` and binds the
[visible dots](../MeasuredDot.tsx) with the returned refs. The chart address stays the same when the style
changes. A new layout replaces the previous targets. Old measurements cannot authorize a point
on the new chart. [The screen connection](../useScreen.ts) applies updates to both snapshots,
acknowledges the read and asks the assistant to show a finding on one measured mark.

Each [renderer](gallery.ts) takes the same [drawing contract](contract.ts). To add an example,
draw the data and call `target` once per row with the row index and the location on the chart.
Keep captions, weekly totals, axes and decorative shapes out of the mark count. Add the style to
the gallery and the [browser check](../../../../scripts/custom-browser.mjs).

These examples assume five consecutive days of synthetic sales, each between $20,000 and $65,000.
The waterfall contains only positive contributions and the treemap has one level. For other data,
choose an appropriate scale and define how signed amounts, missing days and empty totals should work.
The examples need no external renderer, credentials or model.

See [four ways to draw a range](../ranges/README.md) for the same controls with two measurements per row.
