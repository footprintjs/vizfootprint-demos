import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { basename, dirname, resolve } from 'node:path';
import { notices } from './notices.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const outdir = fileURLToPath(new URL('./dist/', import.meta.url));
const { metafile, outputFiles } = await build({
  absWorkingDir: root, entryPoints: ['src/index.mjs'], outdir,
  bundle: true, splitting: true, minify: true, platform: 'browser', format: 'esm',
  target: 'es2022', outExtension: { '.js': '.mjs' }, chunkNames: 'chunks/[name]-[hash]',
  // Strands exports an optional server-side file store. The unused export
  // must disappear in browser builds, including its dynamic import of path.
  external: ['path'], metafile: true, write: false,
});
// Keep only outputs reachable from the entry, including lazy imports. Some
// SDKs re-export optional features whose chunks survive the first bundle pass.
const reachable = new Set(['dist/index.mjs']);
for (const path of reachable) {
  const output = metafile.outputs[path];
  for (const dep of output.imports) reachable.add(dep.path);
  if (output.imports.some(i => i.external)) throw new Error('Unexpected external import in ' + path);
  if (Object.keys(output.inputs).some(i => i.endsWith('/session/file-storage.js'))) {
    throw new Error('Node file storage reached the browser');
  }
}
const legal = await notices(root, [...reachable].map(path => metafile.outputs[path]));
const selected = new Set([...reachable].map(path => resolve(root, path)));
await rm(outdir, { recursive: true, force: true });
for (const file of outputFiles) {
  if (!selected.has(file.path)) continue;
  await mkdir(dirname(file.path), { recursive: true });
  await writeFile(file.path, file.contents);
  console.log(basename(file.path), file.contents.length, 'bytes,', gzipSync(file.contents).length, 'gzipped');
}
await writeFile(resolve(outdir, 'THIRD_PARTY.txt'), legal);
