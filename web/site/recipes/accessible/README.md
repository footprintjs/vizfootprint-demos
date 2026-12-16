# Harbor Park bike share

Open **Accessible infographics** in the gallery or build the standalone example with
`npm run accessible:page` and open `dist/accessible/index.html`. The station and all
four readings are synthetic. The page works offline without a model or credentials.

## Follow the morning rush

1. At **7 am**, six full squares and one half square show 13 of 20 bikes. The station has
   recorded 22 rides, compared with 18 by the same hour yesterday.
2. Tab to **Bikes available** and press Enter. Open **View data table** below the figure.
   Its one measured row now shows 13 and a selected state. Press Space on the figure
   to clear it. A click works too.
3. Focus the time controls and use the arrow keys. At **8 am** the ride counts match.
   At **9 am** the rack is empty. The table still reports zero bikes.
4. At **10 am** the bike counter is offline. Its figure has no action or table.
   The separate rides table still reports 53. The combined assistant update is unavailable
   until both measurements can be read again.

## Reuse the example

The [page](entry.tsx) imports `IconArray` and `Headline` from
`vizfootprint-ui/infographic`. Each figure represents one record. Changing the hour
clears the selection so a previous record cannot remain selected.

The [local screen connection](../screenConnection.ts) owns one dashboard context.
Each call to `createChartAccess` from `vizfootprint-ui/accessibility` receives that
context, a view ID, a unit and the assistant’s screen port for that view.
The figure uses `screen={access.screen}`. Its sibling `<ChartAccess access={access} announce />`
provides a description, table and polite updates without moving focus. Keep the same
view ID and unit on the figure and reader. Import `vizfootprint-ui/styles.css`
for the focus and announcement styles.

Open **Assistant’s screen context** to inspect the actual local update. It includes one
measurement for bikes and one for rides on a full read. The ten decorative tiles, the
denominator and yesterday’s reference count do not add measurements. Later updates can
contain just the changes. This example requires both charts before accepting a combined read.

With Playwright Chromium installed, run `npm run accessible:check` after the portable build
or `npm run gallery:check` after the site build. The [browser check](../../../../scripts/accessible-browser.mjs)
uses keyboard and pointer input and checks names, values, focus, announcements and narrow layouts.
