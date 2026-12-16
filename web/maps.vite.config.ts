import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import react from '@vitejs/plugin-react';
import { nndssTables } from '../src/nndss/etl.js';
import { NNDSS_FILES } from '../src/data/files.js';
import { preparePeriods } from './site/nndss/maps/periods.js';
import { brand } from '../scripts/brand/brand.mjs';

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url));
const input = (name: string) => readFileSync(here('../' + name), 'utf8');

// Precompute with the same function as Pages. The offline file carries the
// outlines and results for each disease, without copying all 90,300 cells.
function snapshot(): Plugin {
  return {
    name: 'cdc-map-snapshot',
    async transformIndexHtml(html) {
      const geo = JSON.parse(input(NNDSS_FILES.geo));
      const { cells, diseases, weeks } = nndssTables(input(NNDSS_FILES.snapshot));
      const entries = [];
      for (const disease of diseases) entries.push([disease, await preparePeriods(geo, cells, disease)]);
      const json = JSON.stringify({ geo, diseases, weeks, prepared: Object.fromEntries(entries) });
      const payload = json.replaceAll('<', '\\u003c');
      return html.replace('</head>', () => '<script id="cdc-maps" type="application/json">' + payload + '</script></head>');
    },
  };
}

export default defineConfig({
  root: here('./maps/'),
  plugins: [react(), snapshot(), brand({ offline: true }), viteSingleFile()],
  resolve: { dedupe: ['react', 'react-dom'] },
  build: { outDir: here('../dist/maps/'), emptyOutDir: true },
});
