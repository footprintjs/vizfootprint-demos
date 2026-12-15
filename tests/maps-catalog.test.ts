import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { exampleFor, examples } from '../web/site/nndss/maps/catalog.js';

it('keeps the map guide links unique, documented and routable', () => {
  const guide = readFileSync(new URL('../web/site/nndss/maps/README.md', import.meta.url), 'utf8');
  const ids = examples.map(item => item.id);
  expect(examples.map(item => item.task).sort()).toEqual(['F27', 'F28', 'F29', 'F30', 'F31', 'F32', 'F33', 'F34', 'F35']);
  expect(new Set(ids).size).toBe(examples.length);
  for (const item of examples) {
    expect(guide).toContain('| ' + item.task + ' | `nndss/?example=' + item.id + '`');
    expect(exampleFor(item.id)).toBe(item);
  }
  expect(exampleFor('not-an-example').id).toBe('counts');
  expect(exampleFor(null).id).toBe('counts');
});

it('links the package gallery to registered demos', () => {
  const home = readFileSync(new URL('../web/site/index.html', import.meta.url), 'utf8');
  const links = [...home.matchAll(/href="\.\/nndss\/\?example=([^"]+)"/g)].map(match => match[1]);
  expect(links).toEqual(expect.arrayContaining(['counts', 'replay', 'groups', 'period']));
  for (const link of links) expect(examples.some(item => item.id === link)).toBe(true);
});
