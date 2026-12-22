/** Two small pages that share a style file, built for real: the shared one comes first on both. */
import { afterAll, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build, type Plugin, type Rollup } from 'vite';
import { stylesInOrder } from '../web/stylesInOrder';

const root = realpathSync(mkdtempSync(path.join(tmpdir(), 'styles-in-order-')));
afterAll(() => rmSync(root, { recursive: true }));
const pages = { one: ['library', 'common', 'one'], two: ['library', 'common', 'two'], plain: ['library'], none: [] };
for (const name of ['library', 'common', 'one', 'two']) writeFileSync(path.join(root, `${name}.css`), `.${name} { color: red }`);
for (const [page, styles] of Object.entries(pages)) {
  mkdirSync(path.join(root, page));
  // one page has a style in its HTML too. It goes into the page's own file
  writeFileSync(path.join(root, page, 'index.html'), `<!doctype html><html><head><title>A page</title>${page === 'one' ? '<style>body { margin: 0 }</style>' : ''}</head><body><script type="module" src="./entry.js"></script></body></html>`);
  // the page's own file is imported by a part of the page, as in the real ones
  writeFileSync(path.join(root, page, 'part.js'), `${styles.slice(1).map((name) => `import '../${name}.css';`).join('')} export const part = '${page}';`);
  writeFileSync(path.join(root, page, 'entry.js'), `${styles.slice(0, 1).map((name) => `import '../${name}.css';`).join('')} import { part } from './part.js'; document.title = part;`);
}

/** The style files of each page, by name, in the order its links stand. */
async function linked(...plugins: Plugin[]) {
  const input = Object.fromEntries(Object.keys(pages).map((page) => [page, path.join(root, page, 'index.html')]));
  const { output } = await build({ root, configFile: false, logLevel: 'silent', plugins, build: { write: false, rollupOptions: { input } } }) as Rollup.RollupOutput;
  return Object.fromEntries(Object.keys(pages).map((page) => {
    const html = String((output.find(({ fileName }) => fileName === `${page}/index.html`) as Rollup.OutputAsset).source);
    return [page, [...html.matchAll(/<link rel="stylesheet"[^>]*assets\/([a-z]+)-[^>]*>/g)].map(([, name]) => name)];
  }));
}

describe('style files in the order of the imports', () => {
  it('puts what pages share before what is a page’s own', async () => {
    expect(await linked(stylesInOrder())).toEqual(pages);
  });

  it('is still needed: Vite alone puts the page’s own first', async () => {
    expect((await linked())['one']![0]).toBe('one');
  });
});
