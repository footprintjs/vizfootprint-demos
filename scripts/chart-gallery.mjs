// Drive the Pages output, including the repository subpath and real lazy chunks.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { startProtSite } from '../tests/protSiteServer.ts';

const site = await startProtSite();
try {
  for (const [check, path] of [['accessible', 'accessible/'], ['binding', 'binding/'], ['calendar', 'calendar/'], ['nearby', 'nearby/'], ['network', 'network/'], ['plain', 'plain/'], ['execution', 'execution/'], ['selection', 'selections/'], ['recipes', ''], ['prices', 'prices/'], ['custom', 'custom/'], ['ranges', 'ranges/'], ['catalog', 'catalog/']]) {
    const url = site.url + site.base + 'recipes/' + path;
    const child = spawn(process.execPath, ['scripts/' + check + '-browser.mjs', url], { stdio: 'inherit' });
    const [code] = await once(child, 'exit');
    if (code !== 0) throw new Error(check + ' failed on the built gallery.');
  }
} finally {
  await site.close();
}
