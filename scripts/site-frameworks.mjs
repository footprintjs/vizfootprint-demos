/** Stage the lazy SDK entry and its notices under the same base path as the desk. */
import { cp, mkdir, rm } from 'node:fs/promises';
const target = new URL('../web/site/public/frameworks/', import.meta.url);
await rm(target, { force: true, recursive: true });
await mkdir(target, { recursive: true });
await cp(new URL('../frameworks/dist/', import.meta.url), target, { recursive: true });
