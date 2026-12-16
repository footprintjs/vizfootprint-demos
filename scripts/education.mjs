// Use the pinned library example. Static builds never load the provider or a model key.
import { mkdir, writeFile } from 'node:fs/promises';
import { educationPage } from '../../vizfootprint/demo/education/build.mjs';
import { brandPage } from './brand/brand.mjs';

const output = new URL('../dist/site/education/', import.meta.url);
await mkdir(output, { recursive: true });
// Its source is the library's own example: the page gives its emblem up for the shared logo, and the bar its height.
const css = '#root > header .brand svg { display: none } body > #root { height: calc(100dvh - var(--brand-bar)) }';
await writeFile(new URL('index.html', output), brandPage(await educationPage({ live: false }), { css }));
