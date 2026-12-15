import assert from 'node:assert/strict';
import { verifyPointer } from './chart-pointer.mjs';

// Drive Highcharts itself. No demo data edit or extra assistant read may be needed.
export async function checkAxes(page, ready, packet) {
  const names = () => page.locator('#region option').allTextContents();
  const regions = ['East', 'West', 'South', 'North'];
  async function expectAxes(x, y) {
    await ready(2);
    const { descriptions } = await packet();
    assert.equal(descriptions.changed.length, 1);
    const { chart } = descriptions.changed[0];
    assert.equal(chart.viewId, 'sales');
    assert.deepEqual(chart.channels.x.domain, x);
    assert.deepEqual(chart.channels.y.domain, y);
    assert.deepEqual([chart.marks, chart.omitted], [2, 2]);
  }

  await page.click('#zoom');
  await expectAxes(['West', 'South'], [0, 50]);
  assert.deepEqual(await names(), ['West', 'South']);
  await page.evaluate(() => {
    const series = window.Highcharts.charts.find(Boolean).series[0];
    series.points.find(point => point.category === 'West').graphic.element.setAttribute('data-west', '');
  });
  await page.selectOption('#region', 'West');
  await verifyPointer(page, page.locator('#point'), '#chart [data-west]', 'West after zoom');
  // The edited East bar is outside the visible window. Its value must not be sent.
  await page.click('#change');
  await ready(2);
  assert.deepEqual((await packet()).measurements.changes, []);
  assert.deepEqual(await names(), ['West', 'South']);
  await page.click('#zoom');
  await ready(4);
  assert.deepEqual(await names(), regions);
  assert.match(await page.locator('#facts').innerText(), /East · 27/);

  await page.evaluate(() => window.Highcharts.charts.find(Boolean).series[0].points[0].update(26, true, false));
  await ready(4);
  const edit = await packet();
  assert.deepEqual(edit.descriptions.changed, []);
  assert.deepEqual(edit.measurements.changes.map(m => [m.label, m.measure]), [['East', 26]]);
  assert.match(await page.locator('#facts').innerText(), /East · 26/);

  await page.evaluate(() => window.Highcharts.charts.find(Boolean).yAxis[0].setExtremes(0, 30, true, false));
  await expectAxes(regions, [0, 30]);
  assert.deepEqual(await names(), ['East', 'South']);
  assert.doesNotMatch(await page.locator('#facts').innerText(), /West|North/);

  await page.evaluate(() => {
    window.Highcharts.charts.find(Boolean).addSeries({ type: 'column', data: [1, 2, 3, 4], animation: false }, true, false);
  });
  await page.locator('#screen-status').filter({ hasText: 'unavailable' }).waitFor();
  assert.ok(await page.locator('#point').isDisabled());
  assert.deepEqual(await names(), []);
  await page.evaluate(() => window.Highcharts.charts.find(Boolean).series[1].remove(true, false));
  await ready(2);
  assert.deepEqual(await names(), ['East', 'South']);
  await page.click('[data-engine="d3"]');
  await ready(4);
  assert.ok(await page.locator('#zoom').isHidden());
  assert.equal(await page.locator('#chart').getAttribute('aria-describedby'), null);
  console.log('Highcharts zoom, pointer, reset, renderer edit, y clip, refusal, recovery and teardown passed');
}
