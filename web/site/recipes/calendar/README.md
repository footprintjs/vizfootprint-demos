# Daily wait times

[Open the chart](https://footprintjs.github.io/vizfootprint-demos/recipes/calendar/).
The two desks have one simulated wait per day. On 9 March, South waited
15 minutes and North waited 12.

1. Click **South** in the legend. The chart emphasizes South. Focus a team
   name and use Enter or Space to toggle it.
2. Focus the plot and press **+**. The view narrows to 5–13 March 2026.
   The chart still holds all 34 readings. A pinch or Ctrl/⌘ and scroll
   zooms around the pointer. Shift and drag moves the window.
3. Press **0** to restore the full range. Drag across the plot to select
   original day values. That selection replaces the team selection.

The [entry](entry.tsx) imports `vizfootprint/ui/styles.css` and places the
chart in a `<div className="vzf">` so the controls and chart use the library
styles. `VizLine` accepts the source
rows with `x="day"`, `y="minutes"` and `seriesField="team"`. A session
column declared as a date holds the ISO days. The chart reads `window`
from that view and sends each completed zoom through `onWindow` to
`view.navigate`. A zoom covers whole days and is recorded
in plain dates, such as `2026-03-05`.
`useViewInteractions` supplies the recorded selection and `onEmit`.
`selectSeries` lets a legend entry and its plotted line pick the same team.
Reloading starts a new local session.

After [setup](../../../../README.md#run-it), run these commands from the demo root.

```sh
npx --no-install vite build --config web/recipes.vite.config.ts --mode calendar
node scripts/calendar-browser.mjs
```

Open `dist/calendar/index.html` directly or run `SITE_BASE=/ npm run site:dev` and
open `/recipes/calendar/`. The [browser checks](../../../../scripts/calendar-browser.mjs)
cover the desktop and phone layouts, the zoom bounds, series selection
and reset. They also run in the built gallery.
