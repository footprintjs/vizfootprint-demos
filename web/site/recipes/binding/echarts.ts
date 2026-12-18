import { init, use } from 'echarts/core'
import { ScatterChart } from 'echarts/charts'
import { AriaComponent, GridComponent } from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'
import { echartsAdapter } from 'vizfootprint/ui/binding/echarts'
import type { Renderer } from './model'

use([ScatterChart, GridComponent, AriaComponent, SVGRenderer])

export const mount: Renderer = (container, bind, rows) => {
  const chart = init(container, undefined, { renderer: 'svg' })
  const draw = () => chart.setOption({
    animation: false,
    aria: { enabled: true, label: { description: 'Orders by region. ' + rows.map(row => row.name + ' ' + row.value).join(', ') } },
    grid: { left: 52, top: 16, right: 12, bottom: 50 },
    xAxis: {
      type: 'category', name: 'Region', nameLocation: 'middle', nameGap: 32,
      data: rows.map(row => row.name), axisLabel: { interval: 0 },
    },
    yAxis: { type: 'value', name: 'Orders', nameLocation: 'middle', nameGap: 34, min: 0, max: 50 },
    series: [{
      type: 'scatter', symbol: 'circle', symbolSize: 14,
      itemStyle: { color: '#0d766e', opacity: 1 }, emphasis: { disabled: true },
      data: rows.map(row => [row.name, row.value]),
    }],
  }, { notMerge: true })

  draw()
  const binding = bind(echartsAdapter(chart, () => ({
    description: {
      kind: 'scatter', title: 'Orders by region',
      channels: {
        x: { field: 'region', scale: 'band', domain: rows.map(row => row.name) },
        y: { field: 'orders', scale: 'linear', domain: [0, 50] },
      },
    },
    points: rows.map(({ name, value }) => ({ key: name, label: name, x: name, measure: value })),
  })))
  const resize = new ResizeObserver(() => {
    if (chart.getWidth() === container.clientWidth && chart.getHeight() === container.clientHeight) return
    binding.invalidate()
    chart.resize()
  })
  resize.observe(container)
  return {
    update(next) {
      binding.invalidate()
      rows = next
      draw()
    },
    dispose() {
      resize.disconnect()
      binding.dispose()
      chart.dispose()
      container.removeAttribute('role')
      container.removeAttribute('aria-label')
    },
  }
}
