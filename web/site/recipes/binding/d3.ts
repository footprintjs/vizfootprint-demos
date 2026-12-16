import { select } from 'd3-selection'
import { d3Adapter } from 'vizfootprint-ui/binding/d3'
import type { Renderer, Row } from './model'

const y = (orders: number) => 250 - orders * 236 / 50
const channels = (rows: readonly Row[]) => ({
  x: { field: 'region', scale: 'band', domain: rows.map(row => row.name) },
  y: { field: 'orders', scale: 'linear', domain: [0, 50] },
})

export const mount: Renderer = (container, bind, rows) => {
  const adapter = d3Adapter<Row>({
    kind: 'bar', title: 'Orders by region', channels: channels(rows),
    mark: row => ({ key: row.name, label: row.name, measure: row.value }),
  })
  const binding = bind(adapter)
  const svg = select(container).append('svg')
    .attr('data-chart', 'd3').attr('role', 'img').attr('viewBox', '0 0 560 300')
    .attr('width', '100%').attr('height', '100%').style('background', 'white')
    .attr('font-family', 'system-ui, sans-serif').attr('font-size', 14)
    .attr('text-anchor', 'middle').attr('fill', '#334155')

  for (const tick of [0, 10, 20, 30, 40, 50]) {
    svg.append('line').attr('x1', 56).attr('x2', 544).attr('y1', y(tick)).attr('y2', y(tick))
      .attr('stroke', tick === 0 ? '#9daabe' : '#e2e1e5')
    svg.append('text').attr('x', 46).attr('y', y(tick) + 5).attr('text-anchor', 'end').text(tick)
  }
  svg.append('text').attr('transform', 'translate(15 132) rotate(-90)').text('Orders')
  svg.append('text').attr('x', 300).attr('y', 294).text('Region')
  const labels = svg.append('g')

  function update(next: readonly Row[]) {
    const settle = adapter.begin()
    const step = 488 / Math.max(1, next.length)
    const width = Math.min(100, 0.56 * step)
    const center = (i: number) => 56 + (i + 0.5) * step
    svg.attr('aria-label', 'Orders by region. ' + next.map(row => row.name + ' ' + row.value).join(', '))
    labels.selectAll<SVGTextElement, Row>('text').data(next, row => row.name).join('text')
      .attr('x', (_, i) => center(i)).attr('y', 272).text(row => row.name)
    const bars = svg.selectAll<SVGRectElement, Row>('rect').data(next, row => row.name).join('rect')
      .attr('data-region', row => row.name).attr('fill', '#5f42bf')
      .attr('x', (_, i) => center(i) - width / 2).attr('width', width)
      .attr('y', row => y(row.value)).attr('height', row => y(0) - y(row.value))
    settle(svg.node(), bars, { channels: channels(next) })
  }

  update(rows)
  return { update, dispose() { binding.dispose(); svg.remove() } }
}
