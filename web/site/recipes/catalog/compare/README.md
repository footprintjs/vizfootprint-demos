# Comparison and time

[Open the catalog](https://footprintjs.github.io/vizfootprint-demos/recipes/catalog/). Each row describes a synthetic example. The [common chart](../chart.tsx) registers the same coordinates and values the recipe uses for drawing.

| Recipe | What changes | What stays true |
| --- | --- | --- |
| [Bubble](bubble.tsx) | Bay gains 14 paid subscriptions. | Circle area is proportional to the paid count. The visitor and trial dots on the axes stay fixed. |
| [Bullet](bullet.tsx) | West reaches 85 orders. | Its fulfilled and goal dots share an x coordinate. The goal dot is above the bar. |
| [Pareto](pareto.tsx) | Returns overtake Broken. The total rises from 80 to 95 cases. | The line accumulates shares in the new order and ends at 100%. The left scale counts cases and the right scale shows percent. |
| [Error bars](errorbar.tsx) | The West upper percentile rises from 75 to 85 ms. | East's median and P10 both equal 23 ms. They stay horizontally separated at the measured height. The percentiles are inputs. |
| [Time intervals](xrange.tsx) | An extra hour makes Import overlap Review. | Publish starts and ends at 17:00 UTC. Its separate start and end targets mark the same instant. |
| [Signed stacks](signed.ts) | February loses nine more social visits. | Gains and losses accumulate independently from zero. |
| [100% stacks](percent.ts) | Nine additional visits change all three February shares. | Each month totals 100% before rounding. Each individual share is rounded to one decimal place. |
| [Streamgraph](streamgraph.ts) | Nine additional visits widen the Social band in February. | The stack stays centred. Dots measure observations at each month. The intervening edges interpolate. |

[Shared scales](axis.tsx) assume the fixed domains shown here. The [stack calculator](stacks.tsx) expects a positive monthly total for percentages and nonnegative counts for streams. The supplied edits preserve these conditions. For other data, handle absent observations and zero totals before calculating the geometry.
