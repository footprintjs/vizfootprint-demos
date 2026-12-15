# A chart, a selection and a screen tool

[Open the catalog](https://footprintjs.github.io/vizfootprint-demos/recipes/catalog/). Each example draws a different SVG and registers the visible measurements with VizFootprint. The samples use synthetic data. No credentials, requests to a model or third-party chart packages are needed.

## Try it in a minute

1. Open [Error bars](https://footprintjs.github.io/vizfootprint-demos/recipes/catalog/#errorbar). Select the left blue dot for East with a click, Enter or Space. **East P10** reads 23 ms.
2. Choose **East median** under **Target** and press **Point on chart**. The pointer lands on the right green dot at the same height. Your selection stays on the left.
3. Open **Screen context**. Raise the West upper bound by 10 ms. Look for West P90 at 85 ms in the measurement change. The axes and the selected value stay put.
4. Uncheck **Share with screen tools**. Selection still works. The page retires the reader and stays disconnected across chart switches until you enable sharing again or reload. Reconnecting starts with a full snapshot.

[3D scatter](https://footprintjs.github.io/vizfootprint-demos/recipes/catalog/#scatter3d) demonstrates a different change. Switch to the flat view, then raise site C. Its height changes from 5 to 8 metres while the dot stays at the same map coordinates. Both the visible instructions and the chart description explain what the new axes mean.

## Choose an example

| Source and reading guide | Examples |
| --- | --- |
| [Comparison and time](compare/README.md) | Bubble, bullet, Pareto, error bars, signed stacks, 100% stacks, streamgraph, time intervals |
| [Flows and hierarchy](flows/README.md) | Sankey, arc diagram, dependency wheel, organization, tree, sunburst, packed bubbles, Venn, funnel, pyramid |
| [Distributions and space](spatial/README.md) | Bell curve, contour, tile map, polygon, vector, wind barbs, word cloud, item, pictorial, variable pie |
| [Perspective and indicators](perspective/README.md) | Pyramid columns, cylinders, 3D funnel, 3D pyramid, 3D scatter, gauge, solid gauge, timeline, variable width |

## Reuse the pattern

Start with [one recipe](compare/bullet.tsx). The [contract](contract.ts) keeps drawing independent of React state and the assistant. A recipe owns its small dataset, layout and calculation. Its `draw` function returns the SVG drawing, named measurements and a reading note. A name identifies the observation across edits. Give coincident measurements separate visible targets and explain their positions.

- [The registry](registry.ts) imports each recipe on demand. A hash such as `#sankey` opens it directly. The single-file offline build embeds all recipes instead.
- [The chart](chart.tsx) passes the current description to `useCustomChart`. It registers only the visible [measurement dots](../MeasuredDot.tsx). Grid lines, labels, decorative shapes and hidden rows supply no target.
- [The inspector](Exhibit.tsx) measures the plot and keeps selection independent of the requested pointer. [Plot actions](../useMeasuredPlot.ts) check the target label and numeric value against the current reading.
- [The screen connection](../useScreen.ts) uses `createVizDashboardAssistant` and `prepareWithMeasurements`. It applies and acknowledges description and measurement updates together. Either update can be a full snapshot. The tool passes the current snapshot and measured subject to `showFinding`. A stale or ambiguous target cannot justify a successful point.

For a production host, limit the view and fields to what the viewer may share. Retire the reader when that permission or dataset changes. The example checkbox controls this page's local connection. Your application owns authorization. Layouts and edits are specific to these samples. Review the family guide before replacing the data.

## Check changes

Run from the demo root after [installing the sibling projects](../../../../README.md). The browser checks need Playwright Chromium.

```sh
npm test -- --project unit tests/catalog
npm run catalog:page
npm run catalog:check
```

Open `dist/catalog/index.html` for the portable page. Run `npm run site:build` and `npm run gallery:check` to exercise the deployed directory layout and the other chart pages. The [browser checks](../../../../scripts/catalog-browser.mjs) observe the real pointer and compare its centre with the chosen dot, including equal readings, screen access changes and the five flat alternatives.
