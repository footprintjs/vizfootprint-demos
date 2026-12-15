import { expect, it } from 'vitest';
import { limits, planRoute, scenarios } from '../web/site/nndss/maps/engine.js';

it('shows the public adapter choice for each illustrated data size', async () => {
  const routes = await Promise.all(scenarios.map(item => planRoute(item.stats, true)));
  expect(routes.map(read => read.engine)).toEqual(['memory', 'wasm', 'wasm', 'server', 'server']);
  expect(routes.map(read => read.result)).toEqual(['In memory', 'DuckDB-WASM', 'DuckDB-WASM', 'Host server', 'Host server']);
});

it('promotes a wide source when WASM is absent and still keeps small sources local', async () => {
  expect((await planRoute(scenarios[1].stats, false)).engine).toBe('server');
  expect((await planRoute(scenarios[0].stats, false)).engine).toBe('memory');
});

it('can exceed the WASM limit on bytes alone', async () => {
  const bytes = limits.maxWasmBytes;
  expect((await planRoute({ byteSizeEstimate: bytes }, true)).engine).toBe('wasm');
  expect((await planRoute({ byteSizeEstimate: bytes + 1 }, true)).engine).toBe('server');
});
