# D3 with plain JavaScript

[Open the example](https://footprintjs.github.io/vizfootprint-demos/recipes/plain/).
Choose East, enable the 30-order minimum, then return to the first step.
East keeps its identity while hidden and reappears when you replay the pick.

- [session.js](session.js) connects the marks through `bindMarkPicker`. It reads
  the rows that reach this plot from the session, including after a seek.
- [plot.js](plot.js) draws an SVG with D3. Each rendered bar is a keyboard
  button. Its ID points to the same mark for keyboard and pointer input.
- [entry.js](entry.js) applies the theme to the page, renders the chart
  description and lists the session commits. Choose any step to seek to it.
  Changing the palette writes no selection or history step.

The chart description captures what was drawn. The selection is read from the
session. No model, server, React component or API key is involved.
