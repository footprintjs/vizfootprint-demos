import { createReadStream } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import { basename, extname, join, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { MODEL } from './messages.mjs';

const types = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.geojson': 'application/geo+json',
  '.csv': 'text/csv; charset=utf-8',
  '.pdb': 'text/plain', '.sto': 'text/plain', '.txt': 'text/plain',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
}));

export async function builtSite(directory) {
  const root = await realpath(directory);
  const modelTag = '<meta name="cdc-local-model" content="' + MODEL + '">';
  const intentTag = '<meta name="chart-intent-model" content="' + MODEL + '">';
  const withTags = (html, ...tags) => Buffer.from(html.replace('</head>', [...tags, '</head>'].join('\n  ')));
  const explorer = join(root, 'education', 'explore', 'index.html');
  // Validate the base before printing a URL whose scripts would fail to load.
  const entry = join(root, 'nndss', 'index.html');
  if (await realpath(entry) !== entry) throw new Error('Expected a built NNDSS page');
  const page = await readFile(entry, 'utf8');
  if (!page.includes('</head>') || !page.includes('src="/assets/')) throw new Error('Build for /');
  const localPage = withTags(page, modelTag, intentTag);

  return async function serve(req, res) {
    // Inspect the original path before URL normalization. Only regular build files
    // are served. A symlink is never a second route to another file.
    const [raw] = req.url.split('?');
    if (!raw.startsWith('/') || raw.includes('//')) throw new Error('Expected a local path');
    const path = decodeURIComponent(raw);
    const parts = path.slice(1).split('/');
    if (parts.some((part) => part.startsWith('.') || part.includes('\\'))) throw new Error('Invalid path');
    if (path.endsWith('/')) parts.push('index.html');
    const file = join(root, ...parts);
    if (!file.startsWith(root + sep) || await realpath(file) !== file) throw new Error('Outside build');
    const info = await stat(file);
    if (info.isDirectory()) {
      res.writeHead(308, { location: raw + '/' + req.url.slice(raw.length) }).end();
      return;
    }
    const mime = types.get(extname(file)) ?? (basename(file) === 'LICENSE-us-atlas' ? 'text/plain' : null);
    if (!info.isFile() || !mime) throw new Error('Unknown asset');
    let body;
    if (file === entry) body = localPage;
    if (file === explorer) body = withTags(await readFile(file, 'utf8'), intentTag);
    res.writeHead(200, { 'content-type': mime, 'content-length': body?.length ?? info.size });
    if (req.method === 'HEAD') res.end();
    else if (body) res.end(body);
    else await pipeline(createReadStream(file), res);
  };
}
