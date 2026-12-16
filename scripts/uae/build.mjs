import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brandPage } from '../brand/brand.mjs';

const here = dirname(fileURLToPath(import.meta.url));

/** Use the same built public packages, geography and data as both gallery pages. */
export async function buildExplorer(root, target = resolve(root, 'dist/site/education/explore')) {
  const lib = resolve(root, '../vizfootprint');
  const { build } = createRequire(resolve(lib, 'package.json'))('esbuild');
  const out = await build({
    entryPoints: [resolve(here, 'index.jsx')], format: 'iife', bundle: true, write: false,
    outfile: 'explore.js', minify: true, legalComments: 'inline', target: 'es2022', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    nodePaths: [resolve(lib, 'node_modules')],
    alias: {
      'uae-data': resolve(lib, 'demo/education'),
      'area-label': resolve(root, 'web/site/nndss/maps/labels.ts'),
      'react': resolve(lib, 'node_modules/react'),
      'react-dom': resolve(lib, 'node_modules/react-dom'),
    },
    external: ['@duckdb/duckdb-wasm'],
    logOverride: { 'empty-import-meta': 'silent', 'ignored-bare-import': 'silent' },
  });
  const asset = ext => out.outputFiles.find(file => file.path.endsWith(ext)).text;
  const html = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Education in the UAE · VizFootprint</title>
<style>${asset('.css')}</style></head>
<body><main id="explore"></main><script>${asset('.js').replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
  await mkdir(target, { recursive: true });
  await writeFile(resolve(target, 'index.html'), brandPage(html));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await buildExplorer(resolve(here, '../..'));
