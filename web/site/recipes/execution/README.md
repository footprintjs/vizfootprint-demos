# Chart execution lab

Run the gallery build, then open `recipes/execution/`. Run `npm run gallery:check` for the built Chromium walkthrough. This example uses a local synthetic series.

The data module imports `prepareDensePlotAsync` from `vizfootprint/dense`. It can prepare
a picture without loading React. Only the rendering example imports `VizDense` from
`vizfootprint/ui/dense`. Swapping the renderer leaves the projected mark IDs intact.

1. Start at 100,000 samples. Auto keeps this ordered line inline. At 150,000 the line can run in a module worker while its smaller visible index stays local. A blocked default worker falls back before transfer. Compare Inline and Worker on the same data. The time includes creating the index and excludes drawing.
2. Pick the closest visible sample to the center. Switch to OffscreenCanvas, focus the plot and press Enter. Back and Forward restore the recorded picks. Inspect the latest context and zoom into the spike.
3. Switch Sampling to M4 · per column. Compare the number of visible marks with the 600-mark target on the same signal. Each occupied column keeps its own extrema. The gap stays open and the history position stays put.
4. Test memory limits. The example blocks DuckDB startup using an invalid worker URL before any network request. The six-byte UTF-8 input fits only the second allowance.

[Preparation](series.ts) · [Renderer and session](entry.tsx) · [Fallback limits](wasm.ts) · [Browser checks](../../../../scripts/execution-browser.mjs)
