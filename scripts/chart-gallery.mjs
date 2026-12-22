// Drive the Pages output, including the repository subpath and real lazy chunks.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { SITE_DIR, startProtSite } from '../tests/protSiteServer.ts';

const site = await startProtSite();
try {
  // A later style file wins, so a page's own comes last: after the library's, StoryDeck's and the one that several recipes share.
  const shared = ['vizfootprint-ui-', 'storydeck-', 'style-'];
  let withLibrary = 0;
  for (const file of (await readdir(SITE_DIR, { recursive: true })).filter((name) => name.endsWith('.html'))) {
    const styles = [...(await readFile(join(SITE_DIR, file), 'utf8')).matchAll(/<link rel="stylesheet"[^>]*\/assets\/([^"]+\.css)"/g)].map(([, name]) => name);
    const right = [...shared.flatMap((start) => styles.filter((name) => name.startsWith(start))), ...styles.filter((name) => !shared.some((start) => name.startsWith(start)))];
    if (styles.join() !== right.join()) throw new Error(`${file} loads ${styles.join(', ')}. The right order is ${right.join(', ')}.`);
    if (styles[0]?.startsWith(shared[0])) withLibrary++;
  }
  if (withLibrary < 15) throw new Error(`Only ${withLibrary} pages load the library's styles.`);
  for (const [check, path] of [['accessible', 'accessible/'], ['binding', 'binding/'], ['calendar', 'calendar/'], ['nearby', 'nearby/'], ['network', 'network/'], ['plain', 'plain/'], ['execution', 'execution/'], ['selection', 'selections/'], ['recipes', ''], ['prices', 'prices/'], ['custom', 'custom/'], ['ranges', 'ranges/'], ['catalog', 'catalog/']]) {
    const url = site.url + site.base + 'recipes/' + path;
    const child = spawn(process.execPath, ['scripts/' + check + '-browser.mjs', url], { stdio: 'inherit' });
    const [code] = await once(child, 'exit');
    if (code !== 0) throw new Error(check + ' failed on the built gallery.');
  }
} finally {
  await site.close();
}
