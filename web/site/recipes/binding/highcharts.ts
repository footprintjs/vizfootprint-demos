import type Highcharts from 'highcharts'
import { highchartsAdapter } from 'vizfootprint-ui/binding/highcharts'
import type { Renderer } from './model'

// An explicit choice loads Highcharts. Its runtime is outside the Pages build.
const script = document.createElement('script')
script.src = 'https://cdn.jsdelivr.net/npm/highcharts@13.1.1/highcharts.js'
script.integrity = 'sha384-FXT8Mj1JsVEsCNEB3qjrU1JPYJ94Ku7uMe0eopjumL2jEkPl1O9YeAZJn+qsOFVW'
script.crossOrigin = 'anonymous'
script.referrerPolicy = 'no-referrer'

export async function load(): Promise<Renderer> {
  const host = window as Window & { Highcharts?: typeof Highcharts }
  if (!host.Highcharts) {
    await new Promise<void>((resolve, reject) => {
      script.onload = () => resolve()
      script.onerror = () => { script.remove(); reject(new Error('Highcharts did not load')) }
      document.head.append(script)
    })
  }
  const H = host.Highcharts!
  return (container, bind, rows) => {
    const chart = H.chart(container, {
      chart: { type: 'column', animation: false, reflow: false, style: { fontFamily: 'system-ui, sans-serif' } },
      title: { text: '' }, legend: { enabled: false }, accessibility: { enabled: false },
      xAxis: { categories: rows.map(row => row.name), title: { text: 'Region' } },
      yAxis: { min: 0, max: 50, tickInterval: 10, title: { text: 'Orders' } },
      series: [{ type: 'column', color: '#4254bf', animation: false, name: 'Orders', data: rows.map(row => row.value) }],
    })
    container.setAttribute('role', 'img')
    const binding = bind(highchartsAdapter(chart, H.addEvent, () => {
      container.setAttribute('aria-label', 'Orders by region. ' + rows.map(r => r.name + ' ' + r.value).join(', '))
      return {
        kind: 'bar', title: 'Orders by region',
        channels: {
          x: { field: 'region', scale: 'band', domain: rows.map(row => row.name) },
          y: { field: 'orders', scale: 'linear', domain: [0, 50] },
        },
      }
    }))
    // Use the panel's actual layout instead of a delayed window resize timer.
    const resize = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = container
      if (chart.chartWidth === clientWidth && chart.chartHeight === clientHeight) return
      binding.invalidate()
      chart.setSize(clientWidth, clientHeight, false)
    })
    resize.observe(container)
    return {
      update(next) {
        binding.invalidate()
        rows = next
        chart.xAxis[0]!.setCategories(rows.map(row => row.name), false)
        chart.series[0]!.setData(rows.map(row => row.value), false)
        chart.redraw(false)
      },
      dispose() {
        resize.disconnect()
        binding.dispose()
        chart.destroy()
        container.removeAttribute('role')
        container.removeAttribute('aria-label')
      },
    }
  }
}
