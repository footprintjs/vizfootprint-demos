/** ONE LOGO. The build puts the bar on every page of the site; no page draws a mark of its own. */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { brandBar, brandPage } from '../scripts/brand/brand.mjs';

const SITE = new URL('../web/site/', import.meta.url);
const files = readdirSync(SITE, { recursive: true }).map(String);
const read = (file: string): string => readFileSync(new URL(file, SITE), 'utf8');

describe('one logo on every demo', () => {
  const pages = files.filter((file) => file.endsWith('index.html'));

  it.each(pages)('%s gets the bar first in its body, and the same tab mark', (page) => {
    const html = brandPage(read(page));
    expect(html).toMatch(/<body[^>]*><viz-brand>/);
    expect(html.match(/<viz-brand>/g)).toHaveLength(1);
    expect(html.match(/rel="icon"/g)).toHaveLength(1);
    expect(html).toContain('href="https://footprintjs.github.io/vizfootprint/demos/"');
  });

  it('leads nowhere in a file that is opened offline', () => {
    expect(brandBar({ offline: true })).not.toContain('href');
    expect(brandBar({ offline: true })).toContain('viz<b>footprint</b>');
  });

  it('refuses a page it has no place in', () => {
    expect(() => brandPage('<p>no page</p>')).toThrow('</head>');
  });

  it('is the only one: no page source draws the name or a logo itself', () => {
    const drawn = files.filter((file) => file.endsWith('.tsx') && /VizFootprint\s*<span|viz<b>|footprint-logo/.test(read(file)));
    expect(drawn).toEqual([]);
  });
});
