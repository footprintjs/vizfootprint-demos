import { select } from 'd3-selection'
import { bindChartContext, createDashboardContext } from 'vizfootprint/ui/binding'
import { d3Adapter } from 'vizfootprint/ui/binding/d3'
import { bindBars } from './session.js'

const svg = select('#plot')
const context = createDashboardContext()
const adapter = d3Adapter({
  kind: 'bar', title: 'Orders by region',
  mark: d => ({ key: d.region, label: d.region, measure: d.orders }),
})
const binding = bindChartContext(context, { viewId: 'plot', adapter })
window.addEventListener('pagehide', event => { if (!event.persisted) binding.dispose() })

const key = d => d.region
const top = d => 212 - d.orders * 4
const axis = svg.append('g').attr('aria-hidden', 'true')
for (let n = 0; n <= 50; n += 10) {
  const y = 212 - n * 4
  axis.append('path').attr('d', 'M38 ' + y + 'h418').attr('stroke', 'var(--vzf-line)')
  axis.append('text').attr('x', 27).attr('y', y + 5).attr('text-anchor', 'end').text(n)
}
const bars = svg.append('g')
const labels = svg.append('g').attr('text-anchor', 'middle').attr('aria-hidden', 'true')

export function draw({ rows, selected }, act) {
  const settle = adapter.begin()
  const center = (_, i) => 38 + (i + 0.5) * 418 / rows.length
  const pick = bindBars(() => rows.map((d, i) => ({
    id: d.region, rowIds: [d.region], x: center(d, i), y: (212 + top(d)) / 2,
  })))
  const choose = d => act(() => pick(d.region))
  const marks = bars.selectAll('rect').data(rows, key).join('rect')
    .attr('x', (d, i) => center(d, i) - 30).attr('width', 60).attr('rx', 5)
    .attr('y', top).attr('height', d => d.orders * 4)
    .attr('role', 'button').attr('tabindex', 0)
    .attr('aria-label', d => d.region + ', ' + d.orders + ' orders')
    .attr('aria-pressed', d => String(d.region === selected))
    .on('click', (_, d) => choose(d))
    .on('keydown', (event, d) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      if (!event.repeat) choose(d)
    })
  labels.selectAll('.name').data(rows, key).join('text').attr('class', 'name')
    .attr('x', center).attr('y', 239).text(key)
  labels.selectAll('.count').data(rows, key).join('text').attr('class', 'count')
    .attr('x', center).attr('y', d => top(d) - 9).text(d => d.orders)
  settle(svg.node(), marks, { channels: {
    x: { field: 'region', scale: 'band', domain: rows.map(key) },
    y: { field: 'orders', scale: 'linear', domain: [0, 50] },
  } })
  return context.read()
}
