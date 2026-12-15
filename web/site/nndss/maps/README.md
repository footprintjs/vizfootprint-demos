# CDC map examples

Open **Map examples** from the gallery or the CDC dashboard’s **How it works** menu. Each example uses the same chart, selection and history. Switch examples to keep investigating. Switching diseases opens a fresh session.

| ID | Link under the site base | Try it | What to check |
| --- | --- | --- | --- |
| F30 | `nndss/?example=counts` | Choose Pertussis, then Giardiasis. | The map distinguishes a reported zero from a missing week. Giardiasis has seven outlines without a measurement. |
| F31 | `nndss/?example=picks` | On Pertussis select Ohio, then Shift-click California. Enter and Shift+Enter also work. | The selected total is 2,509 cases. All 51 measured areas remain in the comparison. |
| F32 | `nndss/?example=layers` | Move the map, hide the dots, then step back. | Dots and boundaries move together. Back restores the overlay. |
| F33 | `nndss/?example=zoom` | Select Ohio alone, zoom to it and replay. | The viewport changes. The comparison keeps 51 areas. Screen context identifies the map change. |
| F34 | `nndss/?example=filter` | After zooming to Ohio, choose **Filter to view** and then **Apply filter**. | Only confirmation changes the comparison. Try a box, a lasso or a radius around the dots. |
| F35 | `nndss/?example=engine` | Choose **1M rows** and toggle DuckDB-WASM. | The plan changes from WASM to the host server. A large byte estimate can change the plan even with few rows. |

## What runs

The site fetches [CDC weekly data](../../../../data/nndss/README.md) and [outlines](../../../../data/geo/PROVENANCE.json) once. The [preparation code](prepare.ts) sums reported cases and uses the public `countRegions` adapter to count distinct measured weeks. A dot is an interior reference point for a reporting area. Its coordinates use the projected US map with insets. Spatial brushes test those points, so distances have map units. No individual case locations are available.

[AreaMap](AreaMap.tsx) mounts the public `GeoMap` and projects the dots. [Explorer](Explorer.tsx) binds the chart and ranking to [one session](session.ts). Panning does not narrow the comparison. An explicit area request goes through `executeSpatialFilter`. The [screen readout](ContextChange.tsx) reports UTF-8 JSON bytes relative to the previous local observation. It never sends the packet to a model.

The [data-size example](engine.ts) calls `executeBySize` with example limits and named routes. No SQL, remote request or timing measurement runs in that panel. The displayed CDC aggregation uses the in-memory adapter. The offline build runs the same preparation function at build time, then ships the 15 measured results and outlines. Filtering, drawing, replay and routing remain interactive offline.

## Build and verify

From the demo package after the [sibling and SDK setup](../../../../README.md#first-this-repo-needs-its-library-beside-it), use Node 22 or 24 with Playwright Chromium installed.

```sh
SITE_BASE=/vizfootprint-demos/ npm run site:build
npm run maps:page
npm run maps:check
npm test -- --project unit tests/maps-catalog.test.ts tests/maps-prepare.test.ts tests/maps-engine.test.ts
```

The single-file example is `dist/maps/index.html`. The site uses a dynamic import. Visiting the gallery and default dashboard loads no map example chunk.

## Add another example

Register its stable link, task and gesture in [catalog.ts](catalog.ts). Use the existing view and public library actions. Derive the current result in [LiveGuide](LiveGuide.tsx). A change of guide alone should leave the cursor and data intact. Update this table and add a browser assertion for the action, its visible result and its effect on history. Keep example-only dependencies out of the default dashboard.
