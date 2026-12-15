import { describe, it, expect } from 'vitest';
import { mapLeader, mapStore, mapSummary } from '../web/site/nndss/framework/map.js';
import { readContext } from '../web/site/nndss/framework/context.js';

const frame = {
  disease: 'A', position: 'one', readOnly: false,
  regions: ['West', 'East', 'South'],
  rows: [{ region: 'West', value: 4 }, { region: 'Outside', value: 10 }, { region: 'South', value: 0 }],
};
describe('the SDK map comparison', () => {
  it('uses the displayed regions and never invents counts for absent areas', () => {
    expect(mapLeader(frame)).toEqual({ name: 'West', count: 4, total: 3, displayed: 1, tied: false });
    expect(mapLeader({ ...frame, rows: [] })).toBeNull();
    expect(mapLeader({ ...frame, rows: [...frame.rows, { region: 'East', value: 4 }] })?.tied).toBe(true);
    expect(mapLeader({ ...frame, rows: [...frame.rows, { region: 'West', value: 5 }] })).toBeNull();
  });
  it('withholds a leader for a duplicate name even if one value is zero', () => {
    const east = { region: 'East', value: 0 };
    const other = { ...east, value: 7 };
    for (const pair of [[east, other], [other, east]]) {
      expect(mapLeader({ ...frame, rows: [...frame.rows, ...pair] })).toBeNull();
    }
    expect(mapLeader({ ...frame, regions: [...frame.regions, 'West'] })).toBeNull();
  });
  it('describes only a current map with explicit measured, tied and absent counts', () => {
    let cursor = 'one';
    const store = mapStore(() => cursor);
    expect(mapSummary(store)).toContain('unavailable');
    store.publish(frame);
    expect(mapSummary(store)).toContain('Highest displayed is West (4 cases). 1 of 3');
    store.publish({...frame, rows: [...frame.rows, { region: 'East', value: 4 }]});
    expect(mapSummary(store)).toContain('joint leaders');
    store.publish({...frame, rows: []});
    expect(mapSummary(store)).toContain('No verified leader');
    store.publish({...frame, readOnly: true});
    expect(mapSummary(store)).toContain('unavailable');
    store.publish(frame);
    cursor = 'two';
    expect(mapSummary(store)).toContain('unavailable');
  });
  it('retires a comparison when the cursor moves or the chart unmounts', () => {
    let cursor = 'one';
    const store = mapStore(() => cursor);
    store.publish(frame);
    const initial = store.current()!;
    expect(store.matches(initial)).toBe(true);
    cursor = 'two';
    expect(store.matches(initial)).toBe(false);
    cursor = 'one';
    store.publish(null);
    expect(store.matches(initial)).toBe(false);
    store.publish(frame);
    expect(store.matches(initial)).toBe(false);
  });
  it('uses unchanged parts only with the matching earlier read', () => {
    const original = readContext({ok:true, basis:{asOf:'a'},activeSelections:[],selectedRowCount:42});
    const delta = {ok:true,basis:{asOf:'b'},since:{requested:'a',served:'delta'}};
    expect(readContext(delta, original)).toEqual({...original,asOf:'b',delta:true});
    expect(readContext({...delta,selectedRowCount:0}, original).selectedRowCount).toBe(0);
    expect(() => readContext(delta)).toThrow();
    expect(() => readContext({...delta,asOf:'c'},original)).toThrow();
    expect(() => readContext({ok:true,basis:{asOf:'new'}},original)).toThrow();
  });
});
