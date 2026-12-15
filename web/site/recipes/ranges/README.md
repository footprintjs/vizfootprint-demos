# Between the low and high

[Try four range views](https://footprintjs.github.io/vizfootprint-demos/recipes/ranges/) using the same synthetic prices as the [candlesticks](../prices/week.ts).

1. Select Friday’s high. Increase it from $118 to $119 and expand **Screen context**. One endpoint changed. Friday’s low stays at $97.
2. Choose **Point to Fri · high**. The pointer lands on the high dot. Switch to **Dumbbell** or **Band** and point again.
3. Select Thursday’s high, then hide it. The whole pair drops out. The chart reports the omission, disables pointing to the absent value and keeps Thursday’s slot empty. Restore that high to recover the selection.

## How to reuse the pattern

- [Geometry](geometry.ts) validates complete pairs on a fixed $90–$122 scale, keeps the original day positions and splits runs at gaps. Both edges of the smooth band use the same interpolation weight. This keeps them ordered between adjacent days.
- [RangePlot](plot.tsx) draws floating columns, connected endpoints, a straight band or a smooth band. Each view asks for two targets per valid day. A single day after a gap has dots and no connecting fill.
- [MeasuredRange](MeasuredRange.tsx) describes the chosen view and gives each low and high a separate label. Only the visible [dots](../MeasuredDot.tsx) carry measurements. A curve between days is a drawing aid.
- [useMeasuredPlot](../useMeasuredPlot.ts) connects the chart to the same local screen tools as [the eight sales views](../custom/README.md). It checks the current selection against the accepted measurement before pointing. These controls are local to the example.

The editor keeps at least $6 between prices to leave room for both targets. The example assumes five distinct weekdays in order. If your data can include equal endpoints, use the [candlestick component](https://github.com/footprintjs/vizfootprint/tree/main/ui/src/candlestick) for separate ticks at the same price.

Run `npm run ranges:page` followed by `npm run ranges:check` for the portable example. The same check runs against the full site via `npm run gallery:check`.
