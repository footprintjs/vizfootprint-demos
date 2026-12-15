// Use the pinned library example. Static builds never load the provider or a model key.
import { mkdir, writeFile } from 'node:fs/promises';
import { educationPage } from '../../vizfootprint/demo/education/build.mjs';

const output = new URL('../dist/site/education/', import.meta.url);
await mkdir(output, { recursive: true });
await writeFile(new URL('index.html', output), await educationPage({ live: false }));
