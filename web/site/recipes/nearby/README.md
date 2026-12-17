# Nearby trips

[Open the scatter plot](https://footprintjs.github.io/vizfootprint-demos/recipes/nearby/).
These 28 trips are synthetic. Pick R08 with the keyboard or tap the point at
4 miles and $18. R08 and R09 have distinct row IDs at the same coordinates,
so both appear. A box around the group returns every trip inside.

[The page](entry.tsx) loads as a separate gallery entry. Use one `vizfootprint`
installation in an existing React app.

```tsx
import { VizScatter } from 'vizfootprint/ui/scatter';
import { createPointIndex } from 'vizfootprint/interaction';
import 'vizfootprint/ui/styles.css';

<VizScatter
  data={trips.map(t => ({ id: t.id, rowIds: [t.id], x: t.miles, y: t.fare }))}
  xField="miles" yField="fare" brushAxis="xy"
  nearby={{
    createIndex: createPointIndex, k: 4, maxDistance: 100,
    onPick: ({ rowIds }) => showNearby(rowIds),
  }}
  onEmit={handleBox}
/>
```

- The chart measures distance between visible centers in SVG units. Here the
  drawing matches the CSS size, so 100 units span 100 pixels. The pressed dot
  counts toward four. The index keeps any ties at the last distance. A smaller
  chart can produce different neighbors, so this page clears the list on resize.
- `nearby.bind` gives the trip buttons the same operation by mark ID. The result
  contains source IDs when every picked mark has a verified row. This example
  supplies one row per mark.
- A drag still emits the chart's two-field cell through `onEmit`. The example
  applies it with `clauseFromWire` and `clauseMatcher` from `vizfootprint/data`.
  There is no neighbor limit on the box.

[Compare search algorithms](https://footprintjs.github.io/vizfootprint/neighbors/).

Run `SITE_BASE=/ npm run site:dev`, then
`node scripts/nearby-browser.mjs http://localhost:5293/recipes/nearby/`.
