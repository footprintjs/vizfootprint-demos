import { Fragment, useLayoutEffect } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Bar } from '@visx/shape'
import { visxAdapter, type VisxContextAdapter } from 'vizfootprint-ui/binding/visx'
import type { Renderer, Row } from './model'

const y = (orders: number) => 250 - orders * 236 / 50

function Orders({ adapter, rows }: { adapter: VisxContextAdapter; rows: readonly Row[] }) {
  const step = 488 / Math.max(1, rows.length)
  const width = Math.min(100, 0.56 * step)
  const center = (i: number) => 56 + (i + 0.5) * step
  const label = 'Orders by region. ' + rows.map(row => row.name + ' ' + row.value).join(', ')

  useLayoutEffect(() => adapter.commit({
    kind: 'bar', title: 'Orders by region',
    channels: {
      x: { field: 'region', scale: 'band', domain: rows.map(row => row.name) },
      y: { field: 'orders', scale: 'linear', domain: [0, 50] },
    },
  }))

  return <svg ref={adapter.root} data-chart="visx" data-renderer="visx" role="img" aria-label={label}
    viewBox="0 0 560 300" width="100%" height="100%" style={{ background: 'white' }}
    fontFamily="system-ui, sans-serif" fontSize={14} textAnchor="middle" fill="#334155">
    {[0, 10, 20, 30, 40, 50].map(tick => <Fragment key={tick}>
      <line x1={56} x2={544} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? '#9daabe' : '#dce2ea'} />
      <text x={46} y={y(tick) + 5} textAnchor="end">{tick}</text>
    </Fragment>)}
    <text transform="translate(15 132) rotate(-90)">Orders</text>
    <text x={300} y={294}>Region</text>
    {rows.map(({ name, value }, i) => <Fragment key={name}>
      <text x={center(i)} y={272}>{name}</text>
      <Bar data-region={name} x={center(i) - width / 2} y={y(value)} width={width}
        height={y(0) - y(value)} fill="#4254bf"
        innerRef={adapter.bar({ key: name, label: name, measure: value })} />
    </Fragment>)}
  </svg>
}

export const mount: Renderer = (container, bind, rows) => {
  const adapter = visxAdapter()
  const binding = bind(adapter)
  const root = createRoot(container)
  function update(next: readonly Row[]) {
    flushSync(() => root.render(<Orders adapter={adapter} rows={next} />))
  }
  update(rows)
  return { update, dispose() { binding.dispose(); root.unmount() } }
}
