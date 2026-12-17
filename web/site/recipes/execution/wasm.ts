import { duckdbConnection } from 'vizfootprint/data';
import { buildDashboardAsync } from 'vizfootprint/def';

/** Deliberately invalid local addresses fail before a worker or a WASM download can start. */
const bundle = { mainModule: './unavailable.wasm', mainWorker: './relative-worker.js' };

export async function testWasmLimits(): Promise<string> {
  const csv = 'id\nあ';
  const bytes = new TextEncoder().encode(csv).byteLength;
  for (const maxFallbackBytes of [bytes - 1, bytes]) {
    const dashboard = await buildDashboardAsync(
      {
        actors: { table: { actor: 'user' } },
        data: { items: { engine: 'wasm', csv } },
      },
      {
        openSqlConnection: duckdbConnection({ host: 'browser', bundles: { mvp: bundle, eh: bundle } }),
        wasmLimits: { maxFallbackBytes },
      },
    );
    try {
      const result = await dashboard.createSession().viewQuery({ table: 'items', columns: ['id'] });
      const note = dashboard.notes.join(' ');
      if (maxFallbackBytes < bytes) {
        if (result.ok || dashboard.engines.items !== 'wasm' || !note.includes('maxFallbackBytes')) {
          throw new Error('The dashboard did not refuse the over-budget fallback.');
        }
      } else if (
        !result.ok ||
        dashboard.engines.items !== 'memory' ||
        result.count !== 1 ||
        result.rows[0]?.id !== 'あ' ||
        !note.includes('DuckDB-WASM could not start')
      ) {
        throw new Error('The exact input budget did not preserve the original row in memory.');
      }
    } finally {
      await dashboard.close();
    }
  }
  return `DuckDB unavailable. ${bytes - 1} bytes refused. ${bytes} bytes admitted in memory with 1 row.`;
}
