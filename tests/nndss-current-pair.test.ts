import { describe, expect, it } from 'vitest';
import { onScreenNow } from '../src/nndss/reply.js';

// Supply only the session reads the formatter needs. The map has no encoding controls.
function recorded(values: string[], intents: string[], label = 'saved') {
  const path = intents.map((intent, i) => ({ id: 's' + (i + 1), viewId: 'map', field: 'jurisdiction', cause: { intent } }));
  return {
    overview: async () => ({
      activeSelections: [
        { viewId: 'diseases', field: 'disease', kind: 'point', value: 'Pertussis' },
        { viewId: 'map', field: 'jurisdiction', kind: 'match', value: { values } },
      ],
      effectiveEncodings: {
        diseases: { category: 'disease' }, weeks: { x: 't', y: 'cases' }, trend: { x: 't', y: 'value', color: 'entity' },
      },
      dashboard: { prose: [], proposals: [] },
    }),
    commits: () => path,
    bookmarkViews: () => [{ label }],
  } as unknown as Parameters<typeof onScreenNow>[0];
}

const header = 'On screen now (from the record):';
const pair = '- current dashboard pair: diseases and trend. Other registered views are available on request.';
const charts = '- charts show: diseases(category=disease); trend(x=t, y=value, color=entity)';
const shortPicks = '- selections: diseases: disease point "Pertussis"; map: jurisdiction match {"values":["Ohio","Texas"]}';
const shortActs = '- last acts: #s1 map.jurisdiction — pick Ohio; #s2 map.jurisdiction — add Texas';

describe('current CDC dashboard pair', () => {
  it('leads with both visible encodings and preserves all short values and delimiters', async () => {
    const session = recorded(['Ohio', 'Texas'], ['pick Ohio', 'add Texas']);
    expect(await onScreenNow(session, ['diseases', 'trend'])).toBe(
      [header, pair, charts, shortPicks, shortActs, '- bookmarks: saved'].join('\n'));
    expect(await onScreenNow(session)).toBe([
      header, shortPicks, shortActs,
      '- charts show: diseases(category=disease); weeks(x=t, y=cases); trend(x=t, y=value, color=entity)',
      '- bookmarks: saved',
    ].join('\n'));
  });

  it('keeps both charts, short picks and all six addresses when values and intents overflow', async () => {
    const session = recorded(Array.from({ length: 400 }, (_, i) => 'Area ' + i), Array(6).fill('very long intent '.repeat(100)));
    const block = await onScreenNow(session, ['diseases', 'trend']);
    expect(block.length).toBeLessThanOrEqual(2000);
    expect(block.split('\n').slice(0, 3)).toEqual([header, pair, charts]);
    expect(block).toContain('- selections: diseases: disease point "Pertussis"; map: jurisdiction match [value omitted]');
    for (let i = 1; i <= 6; i++) expect(block).toContain(`#s${i} map.jurisdiction — [intent omitted]`);
    expect(block).not.toMatch(/Area 0|weeks\(|very long intent/);
  });

  it('discloses a skipped multiline label without claiming an encoding for the map', async () => {
    const block = await onScreenNow(recorded(['Ohio'], [], 'partial\n' + 'x'.repeat(2000)), ['map', 'trend']);
    expect(block).toContain('- current dashboard pair: map and trend.');
    expect(block).toContain('- charts show: trend(x=t, y=value, color=entity)');
    expect(block).toContain('- last acts: none yet\n- Further details omitted for length.');
    expect(block).not.toContain('partial');
    expect(block.length).toBeLessThanOrEqual(2000);
  });
});
