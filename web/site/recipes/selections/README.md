# Selection lab

Try the same readings with a mouse, touch or a keyboard. The samples are
synthetic and all updates stay in this page. No key or model service is required.

| Example | Try it | What to look for |
| --- | --- | --- |
| Selection | Tap a point, drag a radius, then draw a lasso. Try Back and Forward after resizing. | The linked bars follow the accepted row keys. Replaying a step restores those keys even when the marks have moved. |
| Live data | Send the later update first, then deliver the missing version. | The plot waits for the gap to close. A drag started on an old picture cannot select from a new one. |
| Time and ranges | Widen the confidence band, switch scales and inspect a reading. | The description changes when the band moves, even if the axis limits stay the same. |

Under **Selection**, tab to the plot and move with the arrows. Use Enter for
nearest or radius. For a box, press Space on one corner and Enter on the
other. For a lasso, press Space on successive vertices and Enter to close it.
Escape discards the draft. Moving focus or changing the search strategy adds
no steps. An accepted selection adds a single step.

## Compare styles and sampling

Select a dot, change **Theme** and set **Text** to 125%. Check that the
selection, sample count and history position stay in place. [Palette.tsx](Palette.tsx)
uses one `VizTheme` around the lab. The light, dark and higher-contrast options
are library presets. Copper overrides the brand and dense series ink.

Under **Live data**, pick **Bucket envelope**. It keeps the first, lowest, highest and last
samples of each occupied bucket in observation order. The 451 missing values
separate two runs. Switch to **M4 per column** for a separate envelope
in every occupied drawing column of each run. Try **Zoom to update** for samples 4,200 through 5,400.
The prepared handle in [Feed.tsx](Feed.tsx) reuses the latest geometry and
pick index for palette changes. New data gets a fresh handle. Try all three
renderers and use Back to replay the same source key.

## Reuse the bindings

- [Selection.tsx](Selection.tsx) passes the session to `DashboardContextProvider`
  and spreads the `chart` binding from `useViewInteractions` on the scatter plot.
  The **Search** menu lets you choose Automatic, Scan, Grid or k-d tree. Automatic scans fewer than 512 points and uses a static k-d tree for larger inputs, regardless of the first tap.
  A custom `PointIndexFactory` can also implement `nearest`, `radius`, `box`
  and `lasso`. Its inputs are projected centers and its outputs are positions
  in the supplied array. The binding connects positions to authorized keys.
- [Inspector.tsx](Inspector.tsx) shows the packet beside the current picture.
  It uses `applyDashboardUpdate` to check what a local reader reconstructs.
- [History.tsx](History.tsx) uses the same session for playback.
  [Feed.tsx](Feed.tsx) and [Trends.tsx](Trends.tsx) load on demand.

## Run the example

After the [demo setup](../../../../README.md), run these commands at the demo root.

```sh
npm run selection:page
npm run selection:check
```

Open `dist/selections/index.html` offline. The browser check covers keyboard
navigation, accessible names, selection, context changes and replay at 320,
390 and 1280 pixels. The production gallery also runs the check against the
route mounted below its site base.
