# Harbor charts

These ten examples use synthetic data. Each file exports a [recipe](../contract.ts)
that returns SVG children and named measurements. The [host](../chart.tsx)
draws the focusable dots. Pick a dot, change the data, then restore the sample.
The selection follows its label even when the mark moves.

## Distributions and space

| Example | What the dot measures | What to try |
| --- | --- | --- |
| [Bell curve](bellcurve.tsx) | Fitted normal density in percent per minute. A tick below the axis represents an actual sample time. | Add the 40-minute crossing. The mean moves right and the fit spreads out. Integrate the density over an interval for a modeled probability. |
| [Contour](contour.tsx) | Modeled elevation at a fixed site. The contours and the samples use the same island model. | Raise the summit from 44 to 56 m. The 50 m contour appears and the shoreline stays fixed. |
| [Tile map](tilemap.tsx) | Aggregate rides originating in a district. All districts get the same area. | Elm changes from 18 to 42 rides. Its color changes and every district keeps its position. |
| [Polygon](polygon.tsx) | Enclosed area in square meters at the area centroid. | Move the eastern vertex of North by 18 m. The area grows by 432 m². |
| [Vector](vector.tsx) | Current speed in meters per second at the buoy. Arrows point downstream. | Add 0.8 m/s to the eastward velocity at B2. Its speed changes from 0.78 to 1.49 m/s. |
| [Wind barbs](windbarb.tsx) | Hourly wind speed in knots. A shaft points toward the wind source. | At noon a 25-knot wind has two full barbs and a half barb. At 55 knots it has one flag and a half barb. See the [National Weather Service wind barb guide](https://www.weather.gov/hfo/windbarbinfo). |
| [Word cloud](wordcloud.tsx) | The number of mentions in an aggregate word count. | Add 18 mentions of cove. Its text grows and the other words move to make space. |

## Parts of a whole

| Example | What the dot measures | What to try |
| --- | --- | --- |
| [Item](item.tsx) | District seat total in the key. Each small circle in the chamber represents one seat. | Give Hill five Bay seats. The chamber still has 72 seats. |
| [Pictorial](pictorial.tsx) | Charge at the top of each battery fill. The rectangular interior spans 0–100%. | Heron moves from 38% to 78%, crossing the halfway and three-quarter lines. |
| [Variable pie](variablepie.tsx) | Inner dots give the passenger counts that determine angles. Outer dots give trip durations that determine radii. | Add 24 Cove riders. All angles change and all radii stay fixed. |

## Reusing the drawings

Keep the measurement labels unique and stable as the data changes. The bell
curve needs at least two distinct sample times. Its fixed domain covers 10 to
40 minutes. Check both axis limits when changing the sample. The island uses
one analytic hill with a variable shoreline radius. Its contour helper takes
levels up to the peak. The polygon calculation expects simple, ordered
outlines in a flat coordinate system with equal units on both axes.

The seat layout and its totals go together. Update the row counts when the
chamber size changes. The word layout reserves a box for each word and its
dot, then reports any that cannot fit through `Scene.omitted`. All 16 words
fit in the supplied samples. In the variable pie the four outside labels have
room for one route in each quadrant. Revisit those positions for a different
mix of routes.

Run `npm test -- --project unit tests/catalog-spatial.test.ts` from the demo
root for the math, edit and layout checks.
