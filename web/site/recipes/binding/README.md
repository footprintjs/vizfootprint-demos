# Context Binding demo

[Open the dashboard](https://footprintjs.github.io/vizfootprint-demos/recipes/binding/) · [Library guide](https://github.com/footprintjs/vizfootprint/tree/main/ui/src/binding)

The gallery uses sample orders and the same assistant connection for each renderer. The fixed regional goal gives the assistant a second chart. Change East to see a measurement delta, then hide North to see a description delta. Read again to check an unchanged view. Forget history to request a full picture. No AI service or key is used.

| Example | How the chart connects |
| --- | --- |
| [D3](d3.ts) | Begin before the keyed rectangle join and settle after drawing. |
| [visx](visx.tsx) | Commit after React assigns the SVG root and bar refs. |
| [ECharts](echarts.ts) | Match plotted categories and measurements to individual scatter dots in SVG. |
| [Highcharts](highcharts.ts) | Read the active categories and numeric limits from the live axes after each column redraw. |

Choose **Highcharts** and **Zoom to West and South**. The data still contains four regions. Only the two inside the axis limits appear in the update and the pointer menu. Try pointing at West, then reset the zoom.

The inspector refreshes on each committed draw so you can watch the packets change immediately. Availability can stay the same while measurements change. In a chat app you can read the latest committed view when a turn needs it. A redraw by itself makes no model call.

[The page](entry.ts) loads one renderer at a time. [The connection](../screenConnection.ts) reconstructs the assistant's accepted packets. Its point action uses the latest measured mark. Switching renderers discards that history. The local example enables both descriptions and measurements. A deployed host owns the chart grants, dataset and viewer scope.

Follow the [repository setup](../../../../README.md) to build the site. Run `npm run gallery:check` to exercise all four renderers in Chromium. The [browser check](../../../../scripts/binding-browser.mjs) compares the visible pointer ring with the rendered SVG element and checks refusal after the element becomes hidden.

The public demo requests the pinned Highcharts script from jsDelivr with an integrity check when you choose Highcharts. Local browser tests serve the same bytes from the installed package. Check the applicable [Highcharts terms](https://www.highcharts.com/license) for your use.

## History Binding

[Replay the orders dashboard](https://footprintjs.github.io/vizfootprint-demos/recipes/binding/?history).
Select **East & West**, then **Scripted agent · Below goal**. Each choice replaces
the current filter. The local agent asks for all regions below 40 orders, so
South joins East and West. Go **Back**, try **Forward**, then go **Back** again
and choose **West & South**. Use **Path** to switch between the original and
the new result. The two third steps have different IDs.

The [history panel](historyPanel.ts) loads only in this mode. A real local
Viz session starts with a system selection of all four regions. Separate
user and agent views write to that same session. `historyActions(view)`
requests each move and `timeTravelOf(view.getState())` supplies the steps,
cursor and writers. The controls display refusals from the session.

On each accepted move, `session.viewQuery({})` reads the filtered rows.
The [page](entry.ts) redraws the chosen chart and calls `setDashboardPosition`
with the stable sample version and the confirmed step ID. Open **Inspect the
last context update** to compare `descriptions.cursor` with the displayed ID.
Pointing, resizing, switching renderers and Highcharts zoom leave the path
alone. Moving to another step resets the local zoom.

Open **Explore earlier steps** to load [the reader](earlier.ts). It uses
`openHistoryPages` from `vizfootprint/session` to read the current step
and its ancestors two at a time. The timeline itself uses the session view's
full in-memory history. Reloading the demo starts a new session.

The [history browser check](../../../../scripts/binding-history.mjs) runs
under `npm run gallery:check` and compares the chart, assistant receipts
and cursor across all four renderers and both paths.
